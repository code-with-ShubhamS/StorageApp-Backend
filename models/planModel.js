import mongoose from 'mongoose';

// --- Sub-Schema for Monthly/Yearly Cycles ---
// This defines the structure for a single subscription cycle within a plan.
const CycleSchema = new mongoose.Schema({
    // The price in the smallest currency unit (e.g., paise for INR)
    price: { 
        type: Number, 
        required: true, 
        min: 0,
        description: "Price of the plan cycle in smallest currency unit (e.g., paise)."
    },
    
    // The UNIQUE ID provided by Razorpay for this specific plan/cycle combination.
    razorpayPlanId: { 
        type: String, 
        required: true, 
        unique: true,
        description: "The unique ID from Razorpay for this specific plan (e.g., plan_RW1v8TrC23xypl)."
    },
    
    // Optional fields for display purposes
    originalPrice: { type: Number, default: null },
    savingsText: { type: String, default: null },
}, { _id: false }); // We don't need separate IDs for these embedded documents


const PlanSchema = new mongoose.Schema({
    name: { 
        type: String, 
        required: true, 
        trim: true,
        unique: true 
    },
    storage: { 
        type: String, 
        required: true 
    },
    description: { 
        type: String, 
        required: false 
    },
    features: { 
        type: [String], 
        required: true 
    },
    isPopular: {
        type: Boolean,
        default: false
    },

    // Embedded Cycle Details: Essential for backend logic
    monthly: {
        type: CycleSchema,
        required: true,
        description: "Details for the monthly billing cycle."
    },
    yearly: {
        type: CycleSchema,
        required: true,
        description: "Details for the yearly billing cycle."
    },
}, { 
    timestamps: true 
});

// Export the Mongoose Model
const Plan = mongoose.model('Plan', PlanSchema);
export default Plan;
