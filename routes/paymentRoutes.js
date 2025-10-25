import express from "express";
import {createSubscription} from "../controllers/paymentContoller.js"

const router = express.Router();


router.post('/create-subscription', createSubscription);
// router.post('/subscription-details', createSubscription);

export default router;
