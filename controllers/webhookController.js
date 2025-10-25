import crypto from "crypto";
import Subscription from "../models/subscriptionModel.js"; // Assuming you import your Subscription Mongoose Model
import User from "../models/userModel.js"; // added import for User model
import Razorpay from "razorpay";

const plans = {
  plan_RW1v8TrC23xypl: { quota: 107374182400 }, // 100 GB in KB
  plan_RW1x4N4pMYzaR6: { quota: 1073741824000 }, // 1 TB in KB
  plan_RW1yLc6Iqz0vtG: { quota: 5368709120000 }, // 5 TB in KB
  plan_RW24rk6mz1KDyL: { quota: 107374182400 },
  plan_RW25qceUKvROVS: { quota: 1073741824000 },
  plan_RW26aF1VPKhQn1: { quota: 5368709120000 },
};

export const handleWebhook = async (req, res) => {
  try {
    // 1. --- Signature Verification (CRITICAL SECURITY STEP) ---
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const body = req.body.toString(); // Use the raw body buffer

    // Check if secret is configured
    if (!secret) {
      console.error("WEBHOOK_SECRET is not configured. Aborting webhook.");
      return res.status(500).json({ status: "Error: Webhook secret missing" });
    }

    const razorpaySignature = req.headers["x-razorpay-signature"];
    if (!razorpaySignature) {
      return res.status(403).json({ status: "Error: No signature provided" });
    }
    const isValidSignature= Razorpay.validateWebhookSignature(body,razorpaySignature,secret)
    if (!isValidSignature) {
      console.warn("Webhook Verification Failed: Signature mismatch.");
      return res.status(403).json({ status: "Error: Invalid signature" });
    }
    const eventData = JSON.parse(body);
    const event = eventData.event;
    const data =
      eventData.payload.subscription?.entity ||
      req.body.payload.payment?.entity;

    if (!data) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid payload" });
    }

    // Helper: apply quota once per subscription
    const applyQuotaIfNotApplied = async (subscriptionId, planId, userId) => {
      if (!planId || !userId) return;
      const plan = plans[planId];
      if (!plan || !plan.quota) return;
      const subRecord = await Subscription.findOne({ subscriptionId });
      if (!subRecord) return;
      if (subRecord.quotaApplied) return; // already applied
      // increment user's totalSpace (idempotent guard above)
      await User.findByIdAndUpdate(userId, {
        $inc: { totalSpace: plan.quota },
      });
      // mark subscription as quota applied
      await Subscription.findByIdAndUpdate(subRecord._id, {
        quotaApplied: true,
      });
    };
    console.log("webhook data", data);
    // 2️⃣ Update subscription based on event type
    switch (event) {
      case "subscription.authenticated":
        // mark as authenticated and apply quota
        await Subscription.findOneAndUpdate(
          { subscriptionId: data.id },
          {
            status: "authenticated",
            currentStart: data.current_start,
            currentEnd: data.current_end,
            paidCount: data.paid_count,
            remainingCount: data.remaining_count,
            lastWebhookEvent: event,
          }
        );

        // try to get user id from notes (created subscription includes notes.user_id)
        {
          const planId = data.plan_id || data.planId;
          const userIdFromNotes = data.notes?.user_id;
          if (userIdFromNotes && planId) {
            await applyQuotaIfNotApplied(data.id, planId, userIdFromNotes);
          }
        }
        break;

      case "subscription.activated":
        await Subscription.findOneAndUpdate(
          { subscriptionId: data.id },
          {
            status: "active",
            currentStart: data.current_start,
            currentEnd: data.current_end,
            paidCount: data.paid_count,
            remainingCount: data.remaining_count,
            lastWebhookEvent: event,
          }
        );
        // apply quota if not applied yet
        {
          const planId = data.plan_id || data.planId;
          const userIdFromNotes = data.notes?.user_id || data.notes?.userId;
          if (userIdFromNotes && planId) {
            await applyQuotaIfNotApplied(data.id, planId, userIdFromNotes);
          }
        }
        break;

      case "subscription.charged":
        await Subscription.findOneAndUpdate(
          { subscriptionId: data.id },
          {
            paidCount: data.paid_count,
            remainingCount: data.remaining_count,
            lastWebhookEvent: event,
          }
        );
        break;

      case "subscription.completed":
        await Subscription.findOneAndUpdate(
          { subscriptionId: data.id },
          {
            status: "completed",
            endAt: data.end_at,
            lastWebhookEvent: event,
          }
        );
        break;

      case "subscription.cancelled":
        await Subscription.findOneAndUpdate(
          { subscriptionId: data.id },
          {
            status: "cancelled",
            cancelAt: data.cancel_at,
            lastWebhookEvent: event,
          }
        );
        break;

      case "payment.failed":
        await Subscription.findOneAndUpdate(
          { subscriptionId: data.subscription_id },
          { lastWebhookEvent: event }
        );
        break;

      default:
        console.log("Unhandled event:", event);
        break;
    }

    res.status(200).json({ success: true, message: "Webhook processed" });
  } catch (error) {
    console.error("Webhook error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};
