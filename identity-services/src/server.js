require ('dotenv').config ();
const mongoose = require ('mongoose');
logger = require ('./utils/logger');
const express = require ('express');
const helmet = require ('helmet');
const cors = require ('cors');
const {RateLimiterRedis} = require ('rate-limiter-flexible');
const Redis = require ('ioredis');
const {rateLimit} = require ('express-rate-limit');
const {RedisStore} = require ('rate-limit-redis');
const routes = require ('./routes/identity-service');
const errorHandler = require ('./middleware/errorHandler');

const app = express ();
const PORT = process.env.PORT || 3001;

mongoose
  .connect (process.env.MONGODB_URI)
  .then (() => logger.info ('connected to mongoDb'))
  .catch (e => logger.error ('mongo connection error', e));

const redisClient = new Redis (process.env.REDIS_URL);

//middleware
app.use (helmet ());
app.use (cors ());
app.use (express.json ());

app.use ((req, res, next) => {
  logger.info (`Recieved ${req.method} request to ${req.url}`);
  logger.info (`Req body ${req.body}`);
  next ();
});

//ddos protect

const rateLimiter = new RateLimiterRedis ({
  storeClient: redisClient,
  keyPrefix: 'middleware',
  points: 10,
  duration: 1,
});

app.use ((req, res, next) => {
  rateLimiter.consume (req.ip).then (() => next ()).catch (() => {
    logger.warn (`rate limit exxeceed for ip":${req.ip}`);
    res.status (429).json ({success: false, message: 'too many request'});
  });
});

// ip base rate limit for sensitive endpoints
const sensitiveEndpointsLimiter = rateLimit ({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn (`Sensitive endpoint rate limit excedded for Ip:${req.ip}`);
    res.status (429).json ({success: false, message: 'too many request'});
  },
  store: new RedisStore ({
    sendCommand: (...args) => redisClient.call (...args),
  }),
});

//apply this sensitive endpoints limiter to our routes

app.use ('/api/auth/register', sensitiveEndpointsLimiter);

//routes

app.use ('/api/auth', routes);

//error handle
app.use (errorHandler);
app.listen (PORT, () => {
  logger.info (`identity service running on port ${PORT}`);
});

//unhandle promise rejection

process.on ('unhandleRejection', (reason, promise) => {
  logger.error ('unhandled rejection at ', promise, 'reason:', reason);
});
