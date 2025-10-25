import mongoose from 'mongoose';

// IMPORTANT NOTE: Prices are stored in PAISE (the smallest currency unit) 
// to avoid floating-point errors, which is standard practice for payment gateways.
// (e.g., ₹399 = 39900 paise)

// --- Mongoose Schema Definitions (Copied for Self-Containment) ---

// 1. Cycle Sub-Schema
const CycleSchema = new mongoose.Schema({
    price: { type: Number, required: true, min: 0 },
    razorpayPlanId: { type: String, required: true, unique: true },
    originalPrice: { type: Number, default: null },
    savingsText: { type: String, default: null },
}, { _id: false });

// 2. Main Plan Schema
const PlanSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, unique: true },
    storage: { type: String, required: true },
    description: { type: String, required: false },
    features: { type: [String], required: true },
    isPopular: { type: Boolean, default: false },
    monthly: { type: CycleSchema, required: true },
    yearly: { type: CycleSchema, required: true },
}, { timestamps: true });

// Check if model exists before defining (prevents Mongoose errors in certain environments)
const Plan = mongoose.models.Plan || mongoose.model('Plan', PlanSchema);
// -----------------------------------------------------------------


// --- 3. Your Plan Data (formatted for database insertion) ---
const plansData = [
    {
        name: 'Basic',
        storage: '100 GB',
        features: [
            '100 GB Secure Storage',
            '30-Day File Versioning',
            'Email Support',
            'Standard Speed Transfer',
        ],
        description: 'Ideal for personal files, photo backups, and securing your most important documents.',
        isPopular: false,
        monthly: { 
            price: 39900, // ₹399.00
            razorpayPlanId: 'plan_RW1v8TrC23xypl', 
            originalPrice: null, 
            savingsText: null 
        },
        yearly: { 
            price: 383000, // ₹3830.00
            razorpayPlanId: 'plan_RW24rk6mz1KDyL', 
            originalPrice: 478800, 
            savingsText: '20% OFF' 
        },
    },
    {
        name: 'Pro',
        storage: '1 TB',
        features: [
            '1 TB (1000 GB) Storage',
            '90-Day File Versioning',
            'Priority Chat Support',
            'Advanced Sharing Controls',
            'High Speed Transfer',
        ],
        description: 'Perfect for small teams, professionals, and creatives who handle large media files regularly.',
        isPopular: true,
        monthly: { 
            price: 59900, // ₹599.00
            razorpayPlanId: 'plan_RW1x4N4pMYzaR6', 
            originalPrice: null, 
            savingsText: null 
        },
        yearly: { 
            price: 539100, // ₹5391.00
            razorpayPlanId: 'plan_RW25qceUKvROVS', 
            originalPrice: 718800, 
            savingsText: '25% OFF' 
        },
    },
    {
        name: 'Enterprise',
        storage: '5 TB',
        features: [
            '5 TB (5000 GB) Massive Storage',
            'Unlimited Version History',
            'Dedicated Account Manager',
            'Multi-User Access (up to 5)',
            'Guaranteed Uptime SLA',
        ],
        description: 'Maximum capacity for growing businesses, power users, and large-scale data archiving.',
        isPopular: false,
        monthly: { 
            price: 99900, // ₹999.00
            razorpayPlanId: 'plan_RW1yLc6Iqz0vtG', 
            originalPrice: null, 
            savingsText: null 
        },
        yearly: { 
            price: 839200, // ₹8392.00
            razorpayPlanId: 'plan_RW26aF1VPKhQn1', 
            originalPrice: 1198800, 
            savingsText: '30% OFF' 
        },
    },
];


// --- 4. Database Connection and Insertion Logic ---

// >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>
// !!! IMPORTANT: REPLACE THIS URI WITH YOUR ACTUAL MONGODB CONNECTION STRING !!!
const MONGO_URI = 'mongodb://shubham:shubham123@localhost:27017/StorageApp?authSource=admin'; 
// >>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>

const insertPlans = async () => {
    try {
        console.log('Attempting to connect to MongoDB...');
        await mongoose.connect(MONGO_URI);
        console.log('✅ MongoDB connected successfully.');

        // ⚠️ Safety Check: Clear existing data before inserting new plans
        await Plan.deleteMany({});
        console.log('🗑️ Existing plan data cleared.');

        // Insert the new plans in bulk
        const result = await Plan.insertMany(plansData);
        console.log(`\n🎉 Successfully inserted ${result.length} plan documents.`);
        
        console.log('--- Verification ---');
        const proPlan = await Plan.findOne({ name: 'Pro' });
        console.log(`Pro Plan Monthly Razorpay ID: ${proPlan.monthly.razorpayPlanId}`);
        console.log(`Enterprise Plan Yearly Price (Paise): ${proPlan.yearly.price}`);
    } catch (error) {
        console.error('\n❌ Error during database operation:');
        console.error(error.message);
    } finally {
        await mongoose.disconnect();
        console.log('\n🔒 MongoDB connection closed.');
    }
};

// Execute the insertion function
insertPlans();
