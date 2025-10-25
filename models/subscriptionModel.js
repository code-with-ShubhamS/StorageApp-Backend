import mongoose from "mongoose";

const subscriptionSchema = new mongoose.Schema(
  {
    // Link to your app's user
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Razorpay subscription details
    subscriptionId: {
      type: String,
      required: true,
    },
    planId: {
      type: String,
      required: true,
    },
    // planType: {
    //   type: String,
    //   enum: ["monthly", "yearly"],
    //   required: true,
    // },
    status: {
      type: String,
      enum: [
        "created",
        "authenticated",
        "active",
        "completed",
        "halted",
        "cancelled",
        "paused",
        "expired",
      ],
      default: "created",
    },

    // Billing details
    totalCount: { type: Number, default: 0 },
    paidCount: { type: Number, default: 0 },
    remainingCount: { type: Number, default: 0 },
    quantity: { type: Number, default: 1 },

    // Time-based fields (all Unix timestamps from Razorpay)
    currentStart: { type: Number },
    currentEnd: { type: Number },
    startAt: { type: Number },
    endAt: { type: Number },
    cancelAt: { type: Number },

    // Payment info
    shortUrl: { type: String }, // Razorpay hosted page URL
    customerNotify: { type: Boolean, default: true },
    quotaApplied: { type: Boolean, default: false },


    // Local metadata
    autoRenew: { type: Boolean, default: true },
    lastWebhookEvent: { type: String }, // e.g. 'subscription.activated'

  },
  { timestamps: true }
);

export default mongoose.model("Subscription", subscriptionSchema);
