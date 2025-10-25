import { createClient } from 'redis';

const redisClient = createClient({
    username:process.env.REDIS_USERNAME|| "default",
    password: process.env.REDIS_PASSWORD,
});

redisClient.on('error', err => console.log('Redis Client Error', err));

await redisClient.connect();
console.log("redis connected");
export default redisClient;