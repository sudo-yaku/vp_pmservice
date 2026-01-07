// Intialize global variables here

if (process.env.NODE_ENV != "development") {
    // newrelic monitoring change
    var nr = require('newrelic');
}

global.rootdir = __dirname;
global.config = require('config');
var coreLogger = require(rootdir + '/corelib/AppLogger');
global.restClient = require(rootdir + '/util/RestClient');
global.path = require('path')
global.templateUrlGenerator = path.join(rootdir + '/PMTemplates/GENERATOR_ATTRIBUTES_CHECKLIST.xlsx')
global.templateUrlHvac = path.join(rootdir + '/PMTemplates/HVAC_ATTRIBUTES_CHECKLIST.xlsx')
global.templateUrlHvacOutput = path.join(rootdir + '/PMTemplates/HVAC ATTRIBUTES CHECKLIST WITH DATA.xlsx')
global.pmPOTypeRefData = [];
(config.PMList.runCron == 'YES' || config.PMList.runCron == true) ? config.PMList.runCron = true : config.PMList.runCron = false;
(config.PMList.ignoreBuyerCase == 'YES' || config.PMList.ignoreBuyerCase == true) ? config.PMList.ignoreBuyerCase = true : config.PMList.ignoreBuyerCase = false;
// Import required modules

var express = require('express');
var bodyParser = require('body-parser');
var methodOverride = require('method-override');
var app = express();
const appLogger = coreLogger.initialize('VP_PMSERVICE')
global.logger = coreLogger.getLogger('VP_PMSERVICE')
const morgan = require('morgan')
const swaggerDoc =require('./swagger.json');
const swaggerUi=require('swagger-ui-express');
app.use(morgan(coreLogger.ACCESS_LOG_FORMAT, { "stream": new appLogger.AccessLoggerStream() }))
const expressOasGenerator = require('express-oas-generator');
if (process.env.NODE_ENV !== "production") {
    expressOasGenerator.handleResponses(app, {});
}

Sentry = require('@sentry/node')

// Sentry Initialization
Sentry.init({
     dsn: 'https://90f5ed5ee85d48bfa1c23e320ff65f61@sentry.ebiz.verizon.com/4193',
     release: 'PI23Q4',
     environment: process.env.NODE_ENV
       });


var routes = require(rootdir + '/routes/PM');
var genRunRoutes = require(rootdir + '/routes/GenRunRoutes');
var lockUnlockRoutes = require(rootdir + '/routes/LockUnlock');
let workOrdeRoutes = require(rootdir + '/routes/workOrdeRoutes');
let deviceTestRoutes= require(rootdir + '/routes/DeviceTestRoutes');
let rmuIntegrationRoutes = require(rootdir + '/routes/RMUIntegrationRoutes');
var cron = require('node-cron');
var timeout = require('connect-timeout')

const extConsole = require('./util/ExtConsole');
var database = require(rootdir + '/dao/OraUtil').OraPool;
var cronController = require(rootdir + '/controller/cron');
var async = require('async');
global.oraUtil = new database(config);
global.sentEmail = false;



logger.info(JSON.stringify(config, undefined, 4));
//necessary for REST API
// app.use(timeout('60s'))
app.use(bodyParser.json({ limit: '50mb' }));
app.use(haltOnTimedout)
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(haltOnTimedout)
app.use(methodOverride('X-HTTP-Method-Override'));
app.use(haltOnTimedout)

// Add your routes here, etc.

app.use('/healthcheck', function (req, res) {
    res.sendStatus(200);
});

// Add CORS support

app.use(function (req, res, next) {
    logger.info("Adding CORS support inside the intializing PM service function ");
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    // Pass to next layer of middleware
    next();
});
app.use(haltOnTimedout)

//Trigger manual GC every 3 hours - Apps running under PM2 issue
var runGC = function () {
    logger.info("Enter - run GC  -- time -->" + new Date().toString());
    if (global.gc) {
        global.gc();
        logger.info('After gc ');
    } else {
        logger.info('Garbage collection unavailable.  use --expose-gc '
            + 'when launching node to enable forced garbage collection.');
    }
    logger.info("Exit  - run GC  -- time -->" + new Date().toString());
}
var intVar = setInterval(runGC, config.app.gcInterval);

var router = app.use('/vppm', routes);
app.use('/sectorlock', lockUnlockRoutes);
app.use('/workorder', workOrdeRoutes);
app.use('/deviceTest', deviceTestRoutes);
app.use('/genrun', genRunRoutes);
app.use('/api-docs',swaggerUi.serve,swaggerUi.setup(swaggerDoc));
app.use('/rmu', rmuIntegrationRoutes);

function haltOnTimedout(req, res, next) {
    if (!req.timedout) {
        next();
    }
}





var warmUpOracle = function (donecallback) {
    logger.info("Running 3 DB requests");
    var query = "SELECT 1 FROM DUAL";
    async.parallel([
        function (callback) {
            oraUtil.execute(query, {}, function (err, result) {
                if (err) {
                    logger.info("Error occured while executing warmup query");
                } else {
                    logger.info("warmup query executed successfully");
                }
                callback();
            });
        },
        function (callback) {
            oraUtil.execute(query, {}, function (err, result) {
                if (err) {
                    logger.info("Error occured while executing warmup query");
                } else {
                    logger.info("warmup query executed successfully");
                }
                callback();
            });
        },
        function (callback) {
            oraUtil.execute(query, {}, function (err, result) {
                if (err) {
                    logger.info("Error occured while executing warmup query");
                } else {
                    logger.info("warmup query executed successfully");
                }
                callback();
            });
        }
    ], function (error) {
        logger.info(" Final call back called ");
        return 1;
    });
}

process.on('uncaughtException', function (err) {
    logger.info(err);
});

process.on('unhandledRejection', function (reason, p) {
    logger.info('Unhandled Rejection at: Promise', p, 'reason:', reason);
});

// Created the database pool and start the application
oraUtil.createPool(function (err, pool) {
    if (err) {
        logger.info("Error creating the pool" + err);
        logger.info("Shutting down the service");
        process.exit(0);
    } else {
        app.listen(config.app.port, function () {
            logger.debug("Pool intialized ");
            //Run the warmup queries every 15 minutes
            var intVar = setInterval(warmUpOracle, config.app.oracleRefreshInterval);
            logger.info("PM Service Application started on port : " + config.app.port);
        });
    }
});

process.on('SIGINT', function () {
    logger.info("Caught INT interrupt signal");
    logger.info("This will stop the cron job running too")
    stopScheduler()
});

function stopScheduler() {
    cronController.stopEmailSchedulerInternally(function (data, err) {
        if (err) {
            logger.info(err + '');
        }
        logger.info(data);
        cronController.stopPollSchedulerInternally(function (psData, psErr) {
            if (psErr) {
                logger.info(psErr + '');
            }
            logger.info(psData)
            cronController.stopVendorEmailSchedulerInternally(function (vendorEmailData, vendorEmailErr) {
                if (vendorEmailErr) {
                    logger.info(vendorEmailErr + '');
                }
                logger.info(vendorEmailData)
                cronController.stopMgrEmailSchedulerInternally(function (mgrEmailSyncData, mgrEmailErr) {
                    if (mgrEmailErr) {
                        logger.info(mgrEmailErr + '');
                    }
                    logger.info(mgrEmailSyncData)
                    cronController.stopWeeklyPollSchedulerInternally(function (psWData, psWErr) {
                        if (psWErr) {
                            logger.info(psWErr + '');
                            process.exit(0);
                        }
                        logger.info(psWData)
                        process.exit(0);
                    });
                });
            });
        });
    });
}

// Landing page
router.get('/', function (req, res) {
    res.json({ message: 'Bonjour! It is Landing Page' });
});

if (process.env.NODE_ENV !== "production") {
    expressOasGenerator.handleRequests();
}
