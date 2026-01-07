const redis = require("redis");
let { host, port, password } = config.redisConfiguration;

const client = redis.createClient({ host: host, port: port, password: password });
let isRedis = false;
module.exports = {
    // Function to initialize Redis connection
    async initializeRedisConnection() {
        client.on("connect", function () {
            isRedis = true;
            return;
        });
        client.on("error", function () {
            isRedis = true;
            return;
        });
        if(isRedis){ 
            return isRedis;
        } else {
            await client.connect();
            await client.ping();
        }
    },
    // Function to close Redis connection
    async closeRedisConnection() {
        client.quit();
    },
    // Function to get data from cache
    getDataFromCache(key) {
        const value = client.get(key);
        return value;
    },

    // Function to set data in cache
    async setDataInCache(key, data) {
        await client.setEx(key, 1000, JSON.stringify(data));
    },

    // Function to get all keys from cache
    async getAllKeysFromCache() {
        return client.keys('*');
    },
    // Function to delete key from cache
    deleteKeyFromCache(key) {
        client.del(key);
    },
    // Function to generate the Redis key
    generateRedisKey(prefix, id) {
        return `${String(prefix)}:${String(id)}`;
    },
};

