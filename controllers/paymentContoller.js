import razorpay from "../config/razorpay.js";
import Subscription from "../models/subscriptionModel.js";

export const createSubscription = async (req, res) => {
  try {
    const user = req.user; // Assumed authenticated user object with _id and email
    const { planId } = req.body;

    if (!planId) {
      return res.status(400).json({ error: "Missing Razorpay plan ID." });
    }
    const activeSub = await Subscription.findOne({
      userId: user._id,
      status: "active",
    });

    if (activeSub) {
      return res.status(400).json({
        error: "User already has an active subscription .",
      });
    }
    const REUSE_WINDOW_HOURS = 96;
    const reuseWindow = new Date();
    reuseWindow.setHours(reuseWindow.getHours() - REUSE_WINDOW_HOURS);

    const reusableSub = await Subscription.findOne({
      userId: user._id,
      planId: planId, // Check against the exact Plan ID they are trying to buy
      status: "created", // Or 'pending'
      createdAt: { $gte: reuseWindow }, // Only reusable if created recently
    });

    let subscriptionId;
    let razorpayOptions;
    if (reusableSub) {
      console.log(
        `Reusing existing pending subscription ID: ${reusableSub.subscriptionId}`
      );
      subscriptionId = reusableSub.subscriptionId;
    } else {
      // --- 2. Razorpay API Call ---
      console.log(`Creating new subscription.....`);
      const subscriptionOptions = {
        plan_id: planId,
        total_count: 100, // Sufficiently high number for continuous billing 10 years
        customer_notify: 1,
        notes: {
          user_id: user._id.toString(),
          user_email: user.email,
        },
      };

      const subscription =
        await razorpay.subscriptions.create(subscriptionOptions);

      console.log("subscription", subscription);
      if (!subscription || !subscription.id) {
        console.error("Razorpay API failed to return a subscription ID.");
        return res
          .status(500)
          .json({ error: "Failed to create subscription with Razorpay." });
      }
      subscriptionId = subscription.id;
      const newSub = await Subscription.create({
        userId: user._id,
        subscriptionId,
        planId: subscription.plan_id,
        status: subscription.status, // usually 'created'
        totalCount: subscription.total_count,
        paidCount: subscription.paid_count,
        remainingCount: subscription.remaining_count,
        currentStart: subscription.current_start,
        currentEnd: subscription.current_end,
        customerNotify: subscription.customer_notify,
        shortUrl: subscription.short_url,
        notes: subscription.notes,
      });
      razorpayOptions = subscription;
      console.log("newSub", newSub);
    }
    return res.json({
      message: "Subscription created successfully. Proceed to payment.",
      subscriptionId,
      razorpayOptions,
      user: {
        name: user.name || "User Name",
        email: user.email,
      },
    });
  } catch (error) {
    console.log(error);
    console.error("Error creating subscription:", error.message);
    res
      .status(500)
      .json({ error: "Internal server error during subscription creation." });
  }
};
