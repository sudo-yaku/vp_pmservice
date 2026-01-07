// Intialize global variables here

if (process.env.NODE_ENV !== "development") {
    // newrelic monitoring change
    var nr = require('newrelic');
    var getMetricEmitter = require('@newrelic/native-metrics');
}

global.rootdir = __dirname;
global.config = require('config');
var coreLogger = require(rootdir + '/corelib/AppLogger');
global.restClient = require(rootdir + '/util/RestClient');
global.path = require('path')
global.templateUrlGenerator = path.join(rootdir + '/PMTemplates/GENERATOR ATTRIBUTES CHECKLIST.xlsx')
global.templateUrlHvac = path.join(rootdir + '/PMTemplates/HVAC ATTRIBUTES CHECKLIST.xlsx')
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
app.use(morgan(coreLogger.ACCESS_LOG_FORMAT, { "stream": new appLogger.AccessLoggerStream() }))


var database = require(rootdir+'/dao/OraUtil').OraPool;
global.oraUtil = new database(config);

var routes = require(rootdir + '/routes/PM');
var lockUnlockRoutes = require(rootdir + '/routes/LockUnlock');
let workOrdeRoutes = require(rootdir + '/routes/workOrdeRoutes');
let deviceTestRoutes= require(rootdir + '/routes/DeviceTestRoutes');
var genRunRoutes = require(rootdir + '/routes/GenRunRoutes');

var cron = require('node-cron');
var timeout = require('connect-timeout')

const extConsole = require('./util/ExtConsole');
var cronController = require(rootdir + '/controller/cron');
var async = require('async');
var fs = require('fs'),
istanbul = require('istanbul'),
ASSETS_DIR = istanbul.assetsDir,
existsSync = fs.existsSync || path.existsSync,
url = require('url'),
archiver = require('archiver'),
ZipWriter = require('./zip-writer'),
Report = istanbul.Report,
Collector = istanbul.Collector,
utils = istanbul.utils,
baselineCoverage = {},
JS_RE = /\.js$/;


var im = require('istanbul-middleware');
isCoverageEnabled=true;
im.hookLoader(__dirname,{ verbose: true });
logger.info(JSON.stringify(config, undefined, 4));
//necessary for REST API
app.use(timeout('30s'))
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
app.use('/coverage', im.createHandler({resetOnGet: true}));

function getCoverageObject() {
    /*jslint nomen: true */
    global.__coverage__ = global.__coverage__ || {};
    return  global.__coverage__;
}

app.get('/getreport', function(req, res){
	var collector = new Collector();
	var report = Report.create('json');
	
	var coverageObject = getCoverageObject() || {};
	collector.add(coverageObject);
       report.on('done', function () { console.log('done'); });
	   report.writeReport(collector);
	   res.json({ ok: true });
})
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
app.get('/download', function (req, res) {
        var stream = archiver.createZip(),
            writer = new ZipWriter(stream, process.cwd()),
            coverageObject = getCoverageObject() || {},
            collector = new Collector(),
            baseDir = process.cwd(),
            reports = [
                Report.create('html', { writer: writer, dir: path.join(baseDir, 'lcov-report') }),
                Report.create('lcovonly', { writer: writer, dir: baseDir })
            ];
    
        utils.removeDerivedInfo(coverageObject);
        collector.add(coverageObject);
    
        res.statusCode = 200;
        res.setHeader('Content-type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename=coverage.zip');
        stream.pipe(res);
        writer.writeFile('coverage.json', function (w) {
            w.write(JSON.stringify(coverageObject, undefined, 4));
        });
        reports.forEach(function (report) {
            report.writeReport(collector);
        });
        writer.done();
    });

function haltOnTimedout(req, res, next) {
    if (!req.timedout) {
        next();
    }
}

process.on('uncaughtException',function (err) {
    logger.info(err);
});

process.on('unhandledRejection', function(reason, p){
    logger.info('Unhandled Rejection at: Promise', p, 'reason:', reason);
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
router.get('/', function(req,res)
{
	res.json({message : 'Bonjour! It is Landing Page'});
});

module.exports = {app, stopScheduler, intVar};
