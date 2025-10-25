// --- Assuming this is your main Express application file ---

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import bodyParser from "body-parser"; // Import body-parser
import directoryRoutes from "./routes/directoryRoutes.js";
import fileRoutes from "./routes/fileRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import checkAuth from "./middlewares/authMiddleware.js";
import { connectDB } from "./config/db.js";
import helmet from "helmet";

// --- NEW IMPORTS: Webhook Controller ---
import { handleWebhook } from "./controllers/webhookController.js";

const mySecretKey = process.env.SESSION_SECRET;

await connectDB();

const app = express();
app.use(helmet());

app.use(cookieParser(mySecretKey));

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);

// --- CRITICAL PLACEMENT: Webhook Route (Must be before general JSON parser) ---
// This uses bodyParser.raw() to get the unparsed body, required for Razorpay signature verification.
app.use(
  "/razorpay-webhook",
  bodyParser.raw({ type: "application/json" }),
  handleWebhook
);

// General JSON parsing for all other routes (which will now skip the webhook route)
app.use(express.json());

// --- Your existing middleware and routes ---
app.use("/directory", checkAuth, directoryRoutes);
app.use("/file", checkAuth, fileRoutes);
app.use("/", userRoutes);
app.use("/auth", authRoutes);
app.use("/payments", checkAuth, paymentRoutes);


app.use((err, req, res, next) => {
  console.log(err); // res.status(err.status || 500).json({ error: "Something went wrong!" });
  res.json(err);
});

app.listen(process.env.PORT || 4000, () => {
  console.log(`Server Started`);
});
