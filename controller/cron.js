var async = require('async');
var queryFactory = require('../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var _ = require('lodash');
var moment = require('moment');
var cron = require('node-cron');
var cronSchedule = require('cron').CronJob;
const oracledb = require('oracledb');
var json2xls = require('json2xls');
var fs = require('fs');
var PDFGenerate = require('../controller/PDFGenerate');
var DeviceTest = require('../controller/DeviceTestController');
var OpsTrackerController = require('../controller/OpsTrackerController');
const { sendEmails4Recieve } = require('./1erpS4Controller');
const LockUnlockController = require('./LockUnlockController');

const runPollJob = (config.PMList.runCron == true || config.PMList.runCron == 'true') || false
const runMgrEmailCron = (config.PMList.runMgrEmailCron == true || config.PMList.runMgrEmailCron == 'true') || false
const runCompletedSitesCron = (config.PMList.runCompletedSitesCron == true || config.PMList.runCompletedSitesCron == 'true') || false
const pdfGeneratorJob = (config.PMList.pdfGeneratorCron && config.PMList.pdfGeneratorCron == 'Y') ? true : false;
const poStatusMapper = {
    'PA': 'Pending Approval', 'A': 'Approved', 'D': 'Dispatch',
    'C': 'Closed', 'R': 'Received', 'M': 'Matched', 'O': 'Open', 'DA': 'Denied', 'T': 'To Match', 'X': 'Cancelled'
}
const vduPollingJob = (config.PMList.vduReplacementPolling && config.PMList.vduReplacementPolling == 'Y') ? true : false;
const runHcPolling = (config.PMList.runHcPolling && config.PMList.runHcPolling == 'Y') ? true : false;
const runOswPolling = (config.PMList.runOswPolling && config.PMList.runOswPolling == 'Y') ? true : false;
const syncFuelData = (config.syncFuelData && config.syncFuelData == 'Y') ? true : false;
const runUpdateCompany = (config.vendorCompanyUpdate && config.vendorCompanyUpdate == 'Y') ? true : false;
const syncOSWStatusVP = (config.syncOSWStatusCron && config.syncOSWStatusCron == 'Y') ? true : false;

let REPAIR_ITEM_ID_LIST = [];
let PM_ITEM_ID_LIST = [];
let MATERIAL_ITEM_IDS_LIST = [];

var oneNotificationEndpoint = config.oneNotificationEmail.url;
let emailTaskScheduler = null;
let psPollTaskScheduler = null;
let psWeeklyPollTaskScheduler = null;
let vendorNotifyTaskScheduler = null;
let mgrEmailNotifySchedule = null;
let completedSitesNotifySchedule = null;
let sitesSyncTaskScheduler = null;
let fuelSyncScheduler = null;
let pdfTaskScheduler = null;
let vduTaskScheduler = null;
let projectDetailDel = null;
let vendorCompanyRefScheduler = null;
let syncOSWStatusVPScheduler = null;
let healthCheckPoll = null;
let siteLockUnlockPoll = null;
//sec min hr day month week

vendorCompanyRefScheduler = cron.schedule(`0 0 22 * * 0`, function () {
    cronJobs.updateVendorCompanyRefScheduler(null,null,null);
});

syncOSWStatusVPScheduler = cron.schedule(`0 0 23 * * *`, function() {
    cronJobs.runSyncOSWStatus(null, null, null)
})

emailTaskScheduler = cron.schedule(`0 0 23 * * *`, function () {
    cronJobs.sendEmailToPOTeam();
});
logger.info("Cron Initialized Email", `0 0 23 * * *`)

pdfTaskScheduler = cron.schedule(`0 0 22 * * *`, function () {
    cronJobs.startPdfGenerateScheduler(null, null, null)
});
logger.info("pdfGeneratorJob", pdfGeneratorJob)
logger.info("Cron Initialized PDF", `0 5 * * * *`)

vduTaskScheduler = cron.schedule(`0 0 23 * * *`, function () {
    cronJobs.startvduTaskScheduler(null, null, null)
});
logger.info("vduPollingJob", vduPollingJob)
logger.info("Cron Initialized vDU", `0 0 23 * * *`)

projectDetailScheduler = cron.schedule(`0 0 22 * * 0`, function () {
    cronJobs.startProjectDetailScheduler(null, null, null)
});
logger.info("Cron Initialized projectdetails", `0 0 22 * * 0`)

psPollTaskScheduler = cron.schedule(`0 30 23 * * *`, function () {
    cronJobs.getTodaysPOPollData(null, null, null);
});
logger.info("Cron Initialized PSPOll", `0 30 23 * * *`)

psWeeklyPollTaskScheduler = cron.schedule(`0 0 5 * * SUN`, function () {
    cronJobs.getTodaysPOPollData(null, null, null, true);
});
logger.info("Cron Initialized Weekly PSPOll", `0 0 5 * SUN`)

vendorNotifyTaskScheduler = cron.schedule(`0 0 9 * * *`, function () {
    cronJobs.sendEmailToVendors();
    cronJobs.sendDeviationsEmailToVendors();
});
logger.info("Cron Initialized Email", `0 0 9 * * *`)

mgrEmailNotifySchedule = cron.schedule(`0 0 8 * * *`, function () {
    cronJobs.sendEmailToMgrs(null, null, null);
});
logger.info("Cron Initialized PSPOll", `0 0 8 * * *`)

//run Health check polling for every 2 minutes
healthCheckPoll = cron.schedule(`*/2 * * * *`, function () {
    logger.info("Cron Initialised for healthcheck poll")
    cronJobs.getHealthCheckPoll(null, null, null)
})

// send Completed sites notification to Manager and Buyer every Friday 8am EST
completedSitesNotifySchedule = cron.schedule(`1 0 8 * * FRI`, function () {
    logger.info("Cron Initialized for Completed Sites", `1 0 8 * * FRI`)
    cronJobs.sendCompletedEmailToBuyersMgrs(null, null, null);
},
{
    scheduled: true,
    timezone: "America/New_York"
  }
  );
//run Sector lock polling for every 30 seconds
siteLockUnlockPoll = cron.schedule(`*/30 * * * * *`, function () {
    logger.info("Cron Initialised for sector lock unlock poll")
    cronJobs.getLockUnlockPoll(null, null, null)
})
/*sitesSyncTaskScheduler = cron.schedule(`0 0 4 15 * *`, function () {
    cronJobs.syncSitesData(null, null, null);
});
logger.info("Cron Initialized PSPOll", `0 0 4 15 * *`)*/

fuelSyncScheduler = new cronSchedule(`1 0 23 * * *`, function () {
    logger.info("Cron Initialized for Diesel Fuel Syncup");
    cronJobs.syncFuelDataLevel(null, null, null);
}, null, true, 'America/New_York');


emailTaskScheduler.start();
psPollTaskScheduler.start();
psWeeklyPollTaskScheduler.start();
vendorNotifyTaskScheduler.start();
mgrEmailNotifySchedule.start();
completedSitesNotifySchedule.start();
pdfTaskScheduler.start();
projectDetailScheduler.start();
// sitesSyncTaskScheduler.start();

if(syncFuelData){
    fuelSyncScheduler.start();
    logger.info(`Started polling for Diesel Fuel Sync`)
}

if(vduPollingJob) {
    vduTaskScheduler.start();
    logger.info(`Started polling for vDU Replacement Details`)
}

if (runHcPolling) {
    healthCheckPoll.start();
    logger.info(`Started polling for Lock/Unlock and Healthcheck status`)
}

if (runOswPolling) {
    siteLockUnlockPoll.start();
    logger.info(`Started polling for Lock/Unlock and Healthcheck status`)
}
if(runUpdateCompany){
    vendorCompanyRefScheduler.start();
    logger.info("vendorCompanyRefScheduler cron is started")
}
if (!runUpdateCompany) {
    vendorCompanyRefScheduler.stop();
    logger.info(`Stopped vendorCompanyRefScheduler`)
}
if(syncOSWStatusVP) {
    syncOSWStatusVPScheduler.start();
    logger.info("syncosw status scheduler is started")
}
if(!syncOSWStatusVP) {
    syncOSWStatusVPScheduler.stop();
    logger.info("syncosw status scheduler is stopped")
}
if (!pdfGeneratorJob) {
    pdfTaskScheduler.stop();
    logger.info("Stopped PDF Generation Cron");
    logger.info("Status of Scheduler is:", pdfTaskScheduler.getStatus());

}
if (!vduPollingJob) {
    vduTaskScheduler.stop();
    logger.info("Stopped vDU Cron");
    logger.info("Status of Scheduler is:", vduTaskScheduler.getStatus());

}
if (!runMgrEmailCron) {
    mgrEmailNotifySchedule.stop();
    logger.info("Stopped manager email notifier");
    logger.info("Status of Scheduler is :", mgrEmailNotifySchedule.getStatus());
}
if(!runCompletedSitesCron){
    completedSitesNotifySchedule.stop();
    logger.info("Stopped Buyer email notifier");
    logger.info("Status of Scheduler is :", completedSitesNotifySchedule.getStatus());
}
if (!runHcPolling) {
    healthCheckPoll.stop();
    logger.info(`Stopped polling for Lock/Unlock and Healthcheck status`)
}

if (!runOswPolling) {
    siteLockUnlockPoll.stop();
    logger.info(`Stopped polling for Lock/Unlock and Healthcheck status`)
}
if (!syncFuelData) {
    fuelSyncScheduler.stop();
    logger.info(`Stopped polling for Syncing Fuel Data into DB`)
}

let cronJobs = {
    getCronStatus: function (req, res, next) {
        let status = {
            email: emailTaskScheduler.getStatus(),
            dailyPoll: psPollTaskScheduler.getStatus(),
            weeklyPoll: psWeeklyPollTaskScheduler.getStatus(),
            vendorNotifyEmail: vendorNotifyTaskScheduler.getStatus(),
            mgrNotifyEmail: mgrEmailNotifySchedule.getStatus(),
            buyerNotifyEmail : completedSitesNotifySchedule.getStatus(),
            pdfGenerate: pdfTaskScheduler.getStatus(),
            vduPolling: vduTaskScheduler.getStatus(),
            ProjectDetails: projectDetailScheduler.getStatus(),
            healthCheckPoll: healthCheckPoll.getStatus(),
            siteLockUnlockPoll : siteLockUnlockPoll.getStatus(),
            vendorCompanyRefScheduler : vendorCompanyRefScheduler.getStatus(),
            syncOSWStatusVPScheduler: syncOSWStatusVPScheduler.getStatus()

            // sitesSync: sitesSyncTaskScheduler.getStatus()
        }
        res.status(200).send({ status })
    },
    getSchedulerStatus: function (type) {
        logger.debug(`Getting ${type} Scheduler status. `);
        if (type == 'Email') {
            return emailTaskScheduler.getStatus()
        }
        if (type == 'PSPoll') {
            return psPollTaskScheduler.getStatus()
        }
        if (type == 'PSWeeklyPoll') {
            return psWeeklyPollTaskScheduler.getStatus()
        }
        if (type == 'VendorEmail') {
            return vendorNotifyTaskScheduler.getStatus()
        }
        if (type == 'MgrEmail') {
            return mgrEmailNotifySchedule.getStatus()
        }
        if (type == 'pdf') {
            return pdfTaskScheduler.getStatus()
        }
        if (type == 'projDelete') {
            return projectDetailScheduler.getStatus()
        }
        if(type == "vdu"){
            return vduTaskScheduler.getStatus()
        }
        if(type == "buyerEmail"){
            return completedSitesNotifySchedule.getStatus()
        }
        /*if (type == 'SitesSync') {
            return sitesSyncTaskScheduler.getStatus()
        }*/
        if (type == 'VendorCompanyRef') {
            return vendorCompanyRefScheduler.getStatus();
        }
        if (type == 'syncOswStatusVP') {
            return syncOSWStatusVPScheduler.getStatus()
        }
    },
    /**
     * Email Scheduler
     */
    startProjectDetailScheduler: function (req, res, next) {
        logger.info('##cron##- Starting PMSERVICE project details delete cron');
        console.log(this.getSchedulerStatus('projDelete'))
        let stat = this.getSchedulerStatus('projDelete');
        if (stat && (stat == "scheduled" || stat == 'running')) {
            let query = queryFactory.fetchQuery('getProjsDelete');
            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error while deleting project details");
                    logger.info("Error while deleting project details" + err);
                    res ? res.status(400).json(err) : null
                }
                else {
                    logger.info("deleted successfully" + result);
                     res ? res.status(200).json({ status: 'success' }) : null
                }
            }, { autoCommit: true, rollbackNeeded: true })
        }
        else {
            res.status(400).json({ 'status': ` Project details delete CRON is Unscheduled` })
        }
    },
    stopProjectDetailScheduler: function (req, res, next) {
        logger.info('##CRON##-stopping PMSERVICE project details delete');
        let status = this.getSchedulerStatus('projDelete');
        if (status && status == 'stoped') {
            logger.debug("## CRON ## -  Project details Scheduler is already in stopped state. ");
            let err = new error('500', 'Internal Server Error', " Project details Scheduler is already in stopped state");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## - stopping  Project details Scheduler ");
                projectDetailScheduler.stop();
                logger.debug("## CRON ## - stopped Project details Scheduler ");
                logger.info("Stopped Project details scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while stopping  Project details Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    startPdfGenerateScheduler: function (req, res, next) {
        logger.info('##cron##- Starting PMSERVICE PDF generator');
        console.log(this.getSchedulerStatus('pdf'))
        let stat = this.getSchedulerStatus('pdf');
        if (stat && (stat == "scheduled" || stat == 'running')) {
            PDFGenerate.generateData(req, res, function (err, data) {
                logger.info('Starting PMSERVICE PDF generator');
                if (err) res.status(400).json(err)
                else
                    res.status(200).json(data);
            })
        }
        else {
            res.status(400).json({ 'status': ` Pdf CRON is Unscheduled` })
        }
    },
    startvduTaskScheduler: function (req, res, next) {
        logger.info('##cron##- Starting PMSERVICE vdu Task Cron');
        console.log(this.getSchedulerStatus('vdu'))
        let stat = this.getSchedulerStatus('vdu');
        let params={};
       
        if (stat && (stat == "scheduled" || stat == 'running')) {

            let query = queryFactory.fetchQuery('getTodayVduData');
            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error while getting vDU details");
                    logger.info("Error while getting vDU details" + err);
                    res ? res.status(400).json(err) : null
                }
                else {
                    if(result && result.length > 0){
                        for(let i=0; i< result.length; i++){
                            let passResp = {
                                   "request_id" :  result[i].REQUEST_ID,
                                        "du_id": result[i].VDU_ID,
                                        "project_id": result[i].PROJECT_ID,
                                        "siteName" : result[i].SITE_NAME,
                                        "siteunid" : result[i].SITE_UNID,
                                        "vendorId" :result[i].VENDOR_ID,
                                        "vendorName" : result[i].VENDOR_NAME
                            }
                            
                        DeviceTest.upsertVduData(passResp,true, res);
                        }
                    }
                    else {
                        logger.info("No vDU data available to Poll");
                    }
               
                }
            });
   
        }
        else {
            res.status(400).json({ 'status': ` vDU CRON is Unscheduled` })
        }
    },
    syncFuelDataLevel: function (req, res, next) {
        logger.info('##CRON##- Starting PMSERVICE Diesel Fuel Cron');
         OpsTrackerController.syncFuelDataLevelData(req, res, function(err,data){
            if(err){
                logger.info("Something went wrong "+err);
            }else{
                logger.info("Diesel Fuel CRON Completed Successfully");
            }
         });
        
    },
    updateVendorCompanyRefScheduler: function (req, res, next) {
        logger.info('##cron##- Starting VendorCompanyRefScheduler');
        console.log(this.getSchedulerStatus('VendorCompanyRef'))
        let stat = this.getSchedulerStatus('VendorCompanyRef');
        if (stat && (stat == "scheduled" || stat == 'running')) {
            OpsTrackerController.getMarketRefToUpdate(req, res, function (err, data) {
                if(err){ 
                    logger.info("Something went wrong " + err)
                }
                else{
                    logger.info("VendorCompanyRefScheduler Completed Successfully");
                }
            })
        }
        else {
            logger.info("VendorCompanyRefScheduler is Unscheduled")
        }
    },
    runSyncOSWStatus: function(req, res, next) {
        logger.info('##cron##- Starting runSyncOSWStatus');
        console.log(this.getSchedulerStatus('syncOswStatusVP'))
        let stat = this.getSchedulerStatus('syncOswStatusVP')
        if (stat && (stat == "scheduled" || stat == 'running')) {
            LockUnlockController.syncOswStatus(req, res, function (err, data) {
                if(err){ 
                    logger.info("Something went wrong " + err)
                }
                else{
                    logger.info("runSyncOSWStatus scheduler Completed Successfully");
                }
            })
        }else {
            logger.info("runSyncOSWStatus is Unscheduled");
        }
    },
    stopPdfGenerateScheduler: function (req, res, next) {
        loggerinfo('##CRON##-stopping PMSERVICE pdf generator');
        let status = this.getSchedulerStatus('Pdf');
        if (status && status == 'stoped') {
            logger.debug("## CRON ## -  Pdf Task Scheduler is already in stopped state. ");
            let err = new error('500', 'Internal Server Error', "Pdf Task Scheduler is already in stopped state");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## - stopping Pdf Task Scheduler ");
                pdfTaskScheduler.stop();
                logger.debug("## CRON ## - stopped Pdf Task Scheduler ");
                logger.info("Stopped Pdf Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while stopping Pdf Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    startEmailSchedulerInternally: function () {
        logger.debug("## CRON ## - Starting PMService PO Email Scheduler");
        try {
            emailTaskScheduler.start();
            logger.info("Starting Email Scheduler")
        } catch (error) {
            let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
            logger.debug("## CRON ## - Something went wrong while starting Email Task Scheduler. ", err + '');
        }
    },
    stopEmailSchedulerInternally: function (callback) {
        logger.debug("## CRON ## - Stopping PMService PO Email Scheduler");
        try {
            emailTaskScheduler.stop();
            emailTaskScheduler.destroy();
            callback ? callback('Successfully stopped email scheduler') : null;
            logger.info("Successfully stopped and destroyed email scheduler");
        } catch (err1) {
            logger.debug("## CRON ## - Something went wrong while stopping Email Task Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
            logger.info(err)
            callback ? callback(null, err) : null;
        }
    },
    changeCronSchedulerTimings: function (req, res, next) {
        logger.debug("## CRON ## - Starting PMService PO Email Scheduler");
        let output = {};
        let type = req.query.type;
        let hour = req.query.hour;
        let minute = req.query.minute;
        let dayName = req.query.day || 'SUN';
        dayName = dayName.toUpperCase()

        if (_.isEmpty(type) || type == 'undefined' || type == 'null' || !(["email", "pspoll", 'psweeklypoll'].includes(type.toLowerCase()))) {
            logger.debug("## CRON ## - Invalid parameter passed for type")
            var err = new error("400", "Bad Request", "type cannot be null/undefined/invalid");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (_.isEmpty(hour) || hour == 'undefined' || hour == 'null' || isNaN(hour * 1) || !(hour * 1 >= 0 && hour * 1 < 24)) {
            logger.debug("## CRON ## - Invalid parameter passed for hour")
            var err = new error("400", "Bad Request", "Hour cannot be null/undefined/invalid (should be in 0-23)");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (_.isEmpty(minute) || minute == 'undefined' || minute == 'null' || isNaN(minute * 1) || !(minute * 1 >= 0 && minute * 1 < 60)) {
            logger.debug("## CRON ## - Invalid parameter passed for minute")
            var err = new error("400", "Bad Request", "minute cannot be null/undefined/invalid (should be in 0-59)");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (type.toLowerCase() == 'email') {
            let status = this.getSchedulerStatus('Email')
            if (status && status == 'scheduled') {
                logger.debug("## CRON ## - Email Scheduler is in scheduled state. Stopping and destroying previous cron job")
                emailTaskScheduler.stop();
                emailTaskScheduler.destroy();
            }
            if (cron.validate(`0 ${minute} ${hour} * * *`)) {
                emailTaskScheduler = cron.schedule(`0 ${minute} ${hour} * * *`, function () { //0 19 * * * * , 0 0 0 * *
                    logger.info("Cron reinitialized for Email scheduler", `0 ${minute} ${hour} * * *`)
                    cronJobs.sendEmailToPOTeam();
                });
            }

            status = this.getSchedulerStatus('Email')
            if (status && status == 'scheduled') {
                res.status(200).send({ "Cron Expression": `0 ${minute} ${hour} * * *` })
            } else {
                this.stopEmailSchedulerInternally();
                emailTaskScheduler.start();
                res.status(500).send({ error: "Something went wrong." })
            }
        }

        if (type.toLowerCase() == 'pspoll') {
            let status = this.getSchedulerStatus('PSPoll')
            if (status && status == 'scheduled') {
                logger.debug("## CRON ## - PSPoll Scheduler is in scheduled state. Stopping and destroying previous cron job")
                psPollTaskScheduler.stop();
                psPollTaskScheduler.destroy();
            }
            if (cron.validate(`0 ${minute} ${hour} * * *`)) {
                psPollTaskScheduler = cron.schedule(`0 ${minute} ${hour} * * *`, function () { //0 19 * * * * , 0 0 0 * *
                    logger.info("Cron reinitialized for PS POLL scheduler", `0 ${minute} ${hour} * * *`)
                    cronJobs.getTodaysPOPollData(null, null, null);
                });
            }
            status = this.getSchedulerStatus('PSPoll')
            if (status && status == 'scheduled') {
                res.status(200).send({ "Cron Expression": `0 ${minute} ${hour} * * *` })
            } else {
                this.stopPollSchedulerInternally();
                psPollTaskScheduler.start();
                res.status(500).send({ error: "Something went wrong." })
            }
        }

        if (type.toLowerCase() == 'psweeklypoll') {
            let status = this.getSchedulerStatus('PSWeeklyPoll')
            if (status && status == 'scheduled') {
                logger.debug("## CRON ## - PSWeeklyPoll Scheduler is in scheduled state. Stopping and destroying previous cron job")
                psPollTaskScheduler.stop();
                psPollTaskScheduler.destroy();
            }
            if (cron.validate(`0 ${minute} ${hour} * * ${day}`)) {
                psPollTaskScheduler = cron.schedule(`0 ${minute} ${hour} * * ${day}`, function () { //0 19 * * * * , 0 0 0 * *
                    logger.info("Cron reinitialized for PSWeeklyPoll scheduler", `0 ${minute} ${hour} * * ${day}`)
                    cronJobs.getPollDataFromPS(null, null, null, true);
                });
            }
            status = this.getSchedulerStatus('PSWeeklyPoll')
            if (status && status == 'scheduled') {
                res.status(200).send({ "Cron Expression": `0 ${minute} ${hour} * * ${day}` })
            } else {
                this.stopWeeklyPollSchedulerInternally();
                psWeeklyPollTaskScheduler.start();
                res.status(500).send({ error: "Something went wrong." })
            }
        }
    },
    startEmailScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Starting PMService PO Email Scheduler");
        let output = {};
        let resArray = new Array();
        logger.debug("## CRON ## - Getting Email Scheduler Status");
        let status = this.getSchedulerStatus('Email')
        logger.debug("## CRON ## - Retrieved Email Scheduler Status as ", status);
        if (status && status == 'scheduled') {
            logger.debug("## CRON ## -  Email Task Scheduler is active ");
            let err = new error('500', 'Internal Server Error', "Email Task Scheduler is active");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## - Starting Email Task Scheduler ");
                emailTaskScheduler.start();
                logger.debug("## CRON ## - Started Email Task Scheduler ");
                logger.info("Starting Email Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while starting Email Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
                consle.log("Something went wrong while starting Email Task Scheduler. ", err)
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    stopEmailScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Stopping PMService PO Email Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('Email');
        if (status && status == 'stoped') {
            logger.debug("## CRON ## -  Email Task Scheduler is already in stopped state. ");
            let err = new error('500', 'Internal Server Error', "Email Task Scheduler is already in stopped state");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## - stopping Email Task Scheduler ");
                emailTaskScheduler.stop();
                logger.debug("## CRON ## - stopped Email Task Scheduler ");
                logger.info("Stopped Email Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while stopping Email Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    sendEmailsManually: function (req, res, next) {
        logger.debug("## CRON ## - Sending PO Emaild manually via API call");
        var responseArr = new Array();
        let email = req.query.sendEmailTo;
        let ccEmail = req.query.ccEmail || null
        let isDryRunCheck = req.query.isDryRunCheck
        let pmListId = req.query.pmListId || null;
        let queryPOPMlists = req.query.queryPOPMlists || null;
        let sendReceiveEmail = req.query.sendReceiveEmail || null;
        var output = {};
        var params = {};
        var self = this;

        if (_.isEmpty(isDryRunCheck) || isDryRunCheck == 'undefined' || isDryRunCheck == 'null') {
            logger.debug("## CRON ## - isDryRunCheck should be true/false in API call");
            var err = new error("400", "Bad Request", "Required param isDryRunCheck cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        isDryRunCheck ? isDryRunCheck = isDryRunCheck.toLowerCase() : null

        isDryRunCheck == 'true' ? isDryRunCheck = true : (isDryRunCheck == 'false' ? isDryRunCheck = false : isDryRunCheck = true)

        if (isDryRunCheck) {
            if ((_.isEmpty(email) || email == 'undefined' || email == 'null') && !isDryRunCheck) {
                logger.debug("## CRON ## - email should be a valid value in API call")
                var err = new error("400", "Bad Request", "Required param Email cannot be null/undefined");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }
        } else {
            email = null;
        }

        logger.debug("## CRON ## - Invoking Email Call to POTeam")
        if (config.PMList.erpjob === 'Y'){
             if (sendReceiveEmail){
               return res.status(200).json({message : 'No emails sent'})
             }
        }
        else {
            logger.info("## CRON ## - Invoking Email Call to People Soft PO Team");
            this.sendEmailToPOTeam({ email, ccEmail, isDryRunCheck, pmListId, queryPOPMlists, sendReceiveEmail },function (data) {
                logger.debug("## CRON ## - Emails Sent manually:");
                res.status(200).json(data);
            })
         }
       

    },
    updateNotifyPOTeamStatusFlag: function (itemIds, successPMListSites, sendReceiveOnly = null) {
        logger.info("IN Update Flag");
        logger.info("Update Notify PO Flag in VendorPMList Table");
        let query = queryFactory.fetchQuery('updateNotifyPOFlag');
        let stagingTableQuery = queryFactory.fetchQuery('updateNotifyStateFlag');
        var responseArr = new Array();
        var output = {};
        var params = {};
        var self = this;
        let successReceiveSites = successPMListSites[0].filter(i => i.ACTION == 'RECEIVE').map(j => j["PM LIST ITEM ID"])
        // itemIds = itemIds.map(i =>  i.split(',') ).flat();

        itemIds.length ? params = itemIds : params = itemIds;
        for (let i = 0; i < itemIds.length; i++) {
            query += (i > 0) ? ", :" + i : ":" + i;
            stagingTableQuery += (i > 0) ? ", :" + i : ":" + i;
        }
        query += ")";
        stagingTableQuery += ")";
        if (sendReceiveOnly == 'true') {
            successReceiveSites.length > 0 ? stagingTableQuery += `AND PM_LIST_ITEM_ID IN(${successReceiveSites.toString()})` : null
        }

        params = itemIds;

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMLists");
                logger.debug("## CRON ## - Error updating PMLists NotifyPOFlag: " + err);
                responseArr.push(err);
                output.Error = responseArr;
            }
            else {
                logger.debug("## CRON ## - Updated Notify_PO_FLAG for:" + itemIds + " as 'N'");
                oraUtil.execute(stagingTableQuery, params, function (err1, result, outbinds, rowsAffected) {
                    if (err1) {
                        err1 = new error("500", "Internal Server Error", "Error updating PMList Staging table Notify State Flag");
                        logger.debug("## CRON ## - Error updating PMLists Staging table Notify State Flag: " + err1);
                        responseArr.push(err1);
                        output.Error = responseArr;
                    }
                    else {
                        logger.debug("## CRON ## - Updated PMList Staging table Notify State Flag:" + itemIds + " as 'NOTFIED'");
                        self.sendEmailToNotifyAdmins(successPMListSites, null, function (successData, errorData) {
                            if (errorData) {
                                err1 = new error("500", "Internal Server Error", "Error sending notification to Dev Team");
                                logger.debug("## CRON ## - Error sending notification to Dev Team: " + err1);
                            } else {
                                logger.debug("## CRON ## - Successflly sent notification to Dev Team: ");
                                logger.info("## CRON ## - Successflly sent notification to Dev Team: ")
                            }
                        })
                    }
                });
            }
        }, { rollbackNeeded: true });
    },
    updateGO95PONotifyEmailFlags: function (go95Result) {
        logger.info("IN GO95 Update Flag");
        logger.info("Updating GO95 Notify PO Flags in vendorpm_list_item_iop, vendorpm_process_stg table");
        let costQuery = queryFactory.fetchQuery('updateGO95CostPONotifyEmailFlags');
        let receiveQuery = queryFactory.fetchQuery('updateGO95ReceivePONotifyEmailFlags');
        var responseArr = new Array();
        var output = {};
        var params = {};
        var self = this;

        go95Result.length ? params = Array.from(new Set(go95Result.map(i => i.PM_LIST_ID))) : params = [1];
        for (let i = 0; i < params.length; i++) {
            costQuery += (i > 0) ? ", :" + i : ":" + i;
            receiveQuery += (i > 0) ? ", :" + i : ":" + i;
        }
        costQuery += ")";
        receiveQuery += ' )'

        oraUtil.execute(costQuery, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMLists");
                logger.debug("## CRON ## - Error updating PMLists IOP Cost NotifyPOFlag: " + err);
                responseArr.push(err);
                output.Error = responseArr;
            }
            else {
                logger.debug("## CRON ## - Updated ACTIVITY_TRACKER values of IOP table for:" + params + " as 'COST_NOTIFED'");
                oraUtil.execute(receiveQuery, params, function (err1, result1, outbinds1, rowsAffected1) {
                    if (err1) {
                        err1 = new error("500", "Internal Server Error", "Error updating IOP_table Receive Notify  Flag");
                        logger.debug("## CRON ## - Error updating PMLists IOP table Receive Notify Flag: " + err1);
                        responseArr.push(err1);
                        output.Error = responseArr;
                    }
                    else {
                        logger.debug("## CRON ## - Updated ACTIVITY_TRACKER values of IOP table for:" + params + " as 'RECEIVED NOTIFIED'");
                    }
                });
            }
        }, { rollbackNeeded: true });
    },
    sendEmailToPOTeam: function (manualParams = null, callback) {

        pmPOTypeRefData.forEach(i => {
            if (i.PO_GROUP == 'PM') {
                PM_ITEM_ID_LIST.includes(i.PO_ITEM_ID) ? null : PM_ITEM_ID_LIST.push(i.PO_ITEM_ID)
            }

            if (i.PO_GROUP == 'REPAIR') {
                REPAIR_ITEM_ID_LIST.includes(i.CHILD_ITEM_ID) ? null : REPAIR_ITEM_ID_LIST.push(i.CHILD_ITEM_ID);
                if (i.PO_TYPE_SUB_CATEGORY == "MATERIAL") {
                    MATERIAL_ITEM_IDS_LIST.includes(i.CHILD_ITEM_ID) ? null : MATERIAL_ITEM_IDS_LIST.push(i.CHILD_ITEM_ID);
                }
            }
        })
        let getToBeNotifiedPMLists = queryFactory.fetchQuery('getToBeNotifiedPMListItems');
        let getGO95NotifyQuery = queryFactory.fetchQuery('getGO95PSEmailNotifyData');

        if (manualParams && manualParams.pmListId) {
            manualParams.pmListId = manualParams.pmListId.split(',').map(i => i.trim())
            manualParams.pmListId = "" + manualParams.pmListId.join(",") + ")"
            getToBeNotifiedPMLists += ' where pm_list_id in (' + manualParams.pmListId

            manualParams.queryPOPMlists ? null : getToBeNotifiedPMLists += ' and PO# is null';
        }
        if (manualParams && manualParams.pmListId) {
            getGO95NotifyQuery = getGO95NotifyQuery.replace(/GO95_NOTIFYPO_VIEW/gi, (matched) => `GO95_NOTIFYPO_VIEW where pm_list_id in ( ${manualParams.pmListId} `);
        }
        logger.info(getToBeNotifiedPMLists, getGO95NotifyQuery)
        let responseArr = new Array();
        let output = {};

        let iterationCount = 0;
        let totalViewCount = 0;
        let NNDU_SITES = {};
        let self = this;
        output['data'] = [];

        oraUtil.execute('select count(*) as count from PM_NOTIFYPO_VIEW', {}, function (err, resultCount, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving count of view data");
                logger.debug("## CRON ## - Error retriving count of view data " + err);
                callback ? { data: 'No PMListItems available' } : null
            }
            else {
                let nndu4Query = queryFactory.fetchQuery('getPMTypesRefConfigData');
                nndu4Query += " and ATTRIBUTE_TYPE =:type"
                oraUtil.execute(nndu4Query, { id: 12, type: 'NNDU4_PCBU' }, function (nndu4Err, nndu4Sites) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving NNDU4 data");
                        logger.debug("## CRON ## - Error retriving retriving NNDU4 data " + err);
                        callback ? { data: 'Error retriving NNDU4 sites' } : null
                    }
                    else {
                        nndu4Sites.forEach(site => {
                            NNDU_SITES[site['ATTRIBUTE_VALUE']] = site;
                        })
                        totalViewCount = resultCount[0].COUNT;
                        oraUtil.execute(getGO95NotifyQuery, {}, function (go95err, go95Result) {
                            if (go95err) {
                                err = new error("400", "Not Found", "To be Notified PM Lists are not found for go95");
                                logger.debug("## CRON ## - Error in getting to be Notified PM Lists for go95: " + err);
                                responseArr.push(err);
                                output.Error = responseArr;
                            }
                            else {
                                go95Result = JSON.parse(JSON.stringify(go95Result));
                                if (go95Result.length) {
                                    let go95PMListMapper = {};
                                    go95Result.forEach(i => {
                                        let isNotifyTypeRequestExists = ['COST_NOTIFIED', 'RECEIVE_NOTIFIED'].includes(i.ACTIVTY_TRACKER);
                                        if (go95PMListMapper[i.PM_LIST_ID]) {
                                            if (isNotifyTypeRequestExists) {
                                                go95PMListMapper[i.PM_LIST_ID]['hasNoPendingPolling'] = false;
                                            }
                                        } else {
                                            go95PMListMapper[i.PM_LIST_ID] = {};
                                            go95PMListMapper[i.PM_LIST_ID]['hasNoPendingPolling'] = !isNotifyTypeRequestExists;
                                        }
                                    })
                                    go95Result = go95Result.filter(i => go95PMListMapper[i.PM_LIST_ID]['hasNoPendingPolling'])
                                } else {
                                    go95Result = []
                                }
                                logger.info("## CRON ## - Retrieved data from GO95_NOTIFY_PO_VIEW:" + go95Result.length);
                                oraUtil.execute(getToBeNotifiedPMLists, {}, function (err, result, outbinds, rowsAffected) {
                                    if (err) {
                                        err = new error("400", "Not Found", "To be Notified PM Lists are not found");
                                        logger.debug("## CRON ## - Error in getting to be Notified PM Lists: " + err);
                                        responseArr.push(err);
                                        output.Error = responseArr;
                                    }
                                    else {
                                        result = JSON.parse(JSON.stringify(result));
                                        logger.debug("## CRON ## - Retrieved data from NOTIFY_PO_VIEW:" + result, result.length);
                                        let pmListArrays = {};
                                        let PM_LIST_IDS = [];
                                        let dataList = [...result, ...go95Result].map(i => i)

                                        /* let emailGroup = {}
                                         let poAvailableData= [];
                                         let poNotAvailableData = []
                 
                                         result.forEach(i => {
                                             i.ITEM_ID = i.LINE_ITEM_ID ? i.LINE_ITEM_ID : i.ITEM_ID;
                                             // if (i.LINE_ITEM_ID == 'EXP-PLNT-EQPT-CELL') {
                                             if (item.PO_ITEM_DESCRIPTION == 'MATERIAL' && MATERIAL_ITEM_IDS_LIST.includes(item.LINE_ITEM_ID)) {
                                                 let temp = i["PRICE"];
                                                 i["PRICE"] = i["QTY"];
                                                 i["QTY"] = temp;
                                             }
                                             //if (["EXP-RPR-GEN-CELL", "EXP-PLNT-EQPT-CELL", "EXP-FUEL-GENERATOR", "EXP-RPR-HVAC-CELL"].includes(i.LINE_ITEM_ID)) {
                                             if (REPAIR_ITEM_ID_LIST.includes(i.LINE_ITEM_ID)) {
                                                 i.TRANSACTION_ITEM_DESC = i.TRANSACTION_ITEM_DESC+'^'+ (i.DESCRIPTION ? i.DESCRIPTION : '');
                                             }
                                             if (!i['PO#']) {
                                                 if (emailGroup[i['MANAGER_NAME']]) {
                                                     if (emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO]) {
                 
                                                         if (emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME]) {
                                                             if (emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]) {
                 
                                                                 emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['data'].push(i);
                 
                                                                 emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['ID_LIST'].includes(i.PM_LIST_ID) ? null :
                                                                     emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['ID_LIST'].push(i.PM_LIST_ID);
                 
                                                                 emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['NAME_LIST'].includes(i.PO_REF) ? null :
                                                                     emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['NAME_LIST'].push(i.PO_REF);
                                                             } else {
                                                                 emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE] = {};
                                                                 emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['data'] = [i]
                                                                 emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['ID_LIST'] = [i.PM_LIST_ID];
                                                                 emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['NAME_LIST'] = [i.PO_REF];
                                                             }
                                                         } else {
                                                             emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME] = {};
                                                             emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE] = {};
                                                             emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['data'] = [i]
                                                             emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['ID_LIST'] = [i.PM_LIST_ID];
                                                             emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['NAME_LIST'] = [i.PO_REF];
                                                         }
                                                     } else {
                                                         emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO] = {};
                                                         emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME] = {};
                                                         emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE] = {};
                                                         emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['data'] = [i]
                                                         emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['ID_LIST'] = [i.PM_LIST_ID];
                                                         emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['NAME_LIST'] = [i.PO_REF];
                                                     }
                                                 } else {
                                                     emailGroup[i['MANAGER_NAME']] = {};
                                                     emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO] = {};
                                                     emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME] = {};
                                                     emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE] = {};
                                                     emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['data'] = [i]
                                                     emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['ID_LIST'] = [i.PM_LIST_ID];
                                                     emailGroup[i['MANAGER_NAME']][i.EMAIL_DISTRO][i.VENDOR_NAME][i.PM_TYPE]['NAME_LIST'] = [i.PO_REF];
                                                 }
                                             } else {
                                                 poAvailableData.push(i)
                                             }
                                         })
                 
                                         Object.keys(emailGroup).forEach(mgr => {
                                             Object.keys(emailGroup[mgr]).forEach(email => {
                                                 Object.keys(emailGroup[mgr][email]).forEach(vendor => {
                                                     Object.keys(emailGroup[mgr][email][vendor]).forEach(pmType => {
                                                         let totalLength = emailGroup[mgr][email][vendor][pmType]['data'].length;
                                                         let idMappedData = []
                 
                                                         if(totalLength>400) {
                                                             let noOfSplitUpsNeeded = Math.ceil(totalLength/400)
                                                             let splitArray = [];
                                                             let countVal = 0;
                 
                                                             emailGroup[mgr][email][vendor][pmType]['ID_LIST'].forEach((id, ind) => {
                                                                 let idData = emailGroup[mgr][email][vendor][pmType]['data'].filter(site => site.PM_LIST_ID==id)
                                                                 
                                                                 if(countVal && countVal+idData.length > 400) {
                                                                     idMappedData = splitArray[splitArray.length-1]['data'].map(dataRow => {
                                                                         let row = {
                                                                             ...dataRow,
                                                                             PM_LIST_ID: splitArray[splitArray.length-1]['id'].join(),
                                                                             NAME_LIST: splitArray[splitArray.length-1]['name'].join(),
                                                                             VENDORID_LIST: vendor,
                                                                             PMTYPE_LIST: pmType
                                                                         }
                                                                         return row;
                                                                     })
                                                                     poNotAvailableData.push(...idMappedData)
                 
                                                                     countVal = idData.length;
                                                                     splitArray.push({id:[id], data: idData, name: [idData[0].PO_REF]});
                                                                     if(ind == emailGroup[mgr][email][vendor][pmType]['ID_LIST'].length-1) {
                                                                         idMappedData = splitArray[splitArray.length-1]['data'].map(dataRow => {
                                                                         let row = {
                                                                             ...dataRow,
                                                                             PM_LIST_ID: splitArray[splitArray.length-1]['id'].join(),
                                                                             NAME_LIST: splitArray[splitArray.length-1]['name'].join(),
                                                                             VENDORID_LIST: vendor,
                                                                             PMTYPE_LIST: pmType
                                                                         }
                                                                         return row;
                                                                     })
                                                                     poNotAvailableData.push(...idMappedData)
                                                                     }
                                                                 } else {
                                                                     if(splitArray.length > 0) {
                                                                         splitArray[splitArray.length-1].id = splitArray[splitArray.length-1]['id'].push(id);
                                                                         splitArray[splitArray.length-1].name = splitArray[splitArray.length-1]['name'].push(idData[0].PO_REF);
                                                                         splitArray[splitArray.length-1].data = splitArray[splitArray.length-1]['data'].push(...idData);
                                                                     } else {
                                                                         splitArray.push({id:[id], data: idData, name: [idData[0].PO_REF]});
                                                                     }
                                                                     
                                                                     countVal = idData.length
                                                                 }
                                                             })
                                                         } else {
                                                             idMappedData = emailGroup[mgr][email][vendor][pmType]['data'].map(dataRow => {
                                                                 let row = {
                                                                     ...dataRow,
                                                                     PM_LIST_ID: emailGroup[mgr][email][vendor][pmType]['ID_LIST'].join(),
                                                                     NAME_LIST: emailGroup[mgr][email][vendor][pmType]['NAME_LIST'].join(),
                                                                     VENDORID_LIST: vendor,
                                                                     PMTYPE_LIST: pmType
                                                                 }
                                                                 return row;
                                                             })
                                                             poNotAvailableData.push(...idMappedData)
                                                          }
                                                     })
                                                 })
                                             })
                                         })
                 
                                         dataList = [...poNotAvailableData, ...poAvailableData]
                 */
                                        try {
                                            logger.debug("## CRON ## - Grouping retrieved data by POID");
                                            for (let ind = 0; ind < dataList.length; ind++) {
                                                let item = dataList[ind];

                                                (item.UPDATED_ITEMS && (item.UPDATED_ITEMS.split(',').includes('SCHEDULED_DATE')) && item['SCHEDULED_DATE']) ? item['DUE_DATE'] = item['SCHEDULED_DATE'] : null;
                                                // delete later
                                                item.ITEM_ID = item.LINE_ITEM_ID ? item.LINE_ITEM_ID : item.ITEM_ID;
                                                if (item.PO_ITEM_DESCRIPTION == 'MATERIAL' && MATERIAL_ITEM_IDS_LIST.includes(item.LINE_ITEM_ID)) {
                                                    let temp = item["PRICE"];
                                                    item["PRICE"] = item["QTY"];
                                                    item["QTY"] = temp;
                                                }
                                                //if (["EXP-RPR-GEN-CELL", "EXP-PLNT-EQPT-CELL", "EXP-FUEL-GENERATOR", "EXP-RPR-HVAC-CELL"].includes(item.LINE_ITEM_ID)) {
                                                if (REPAIR_ITEM_ID_LIST.includes(item.LINE_ITEM_ID) && !['TOWER INSPECTION'].includes(item.PM_TYPE)) {
                                                    item.TRANSACTION_ITEM_DESC = item.TRANSACTION_ITEM_DESC + '^' + (item.DESCRIPTION ? item.DESCRIPTION : '');
                                                }
                                                // end dof delete

                                                let projectID = item.PROJECTID.split(' ');
                                                if (pmListArrays[item.PM_LIST_ID]) {
                                                    let itemData = {};
                                                    // the below object creation is not grouped based on whether a PO# is availabe or not intentionaaly
                                                    // this will form the order in which the excel file for PO# is to be sent.
                                                    // So the keys are framed to match the order. This causing the inconisitency

                                                    if (item['PO#']) {
                                                        itemData["ACTION"] = null;
                                                    }
                                                    itemData["PO BU"] = item.PO_BU;
                                                    ((pmListArrays[item.PM_LIST_ID]['pmType'].indexOf('TOWER') > -1) && NNDU_SITES[item.SHIPTOID]) ? itemData['PC BU'] = 'NNDU4' : null;
                                                    if (item['PO#']) {
                                                        itemData["PO ID"] = item['PO#'];
                                                        itemData["LINE"] = item.LINE;
                                                        itemData["SCHEDULE"] = item.SCHEDULE;
                                                    }
                                                    if (item.FIRE_ZONE_SECTOR) {
                                                        itemData['CURRENT PO QTY'] = item.PS_COST;
                                                        itemData['NEW DIFF QTY'] = item.DIFF_COST;
                                                        itemData['NEW QTY TOTAL'] = item.NEW_TOTAL_COST;
                                                        (item.PM_ACTION == 'UPDATE') ? item['UPDATED_ITEMS'] = 'PM_COST' : null;
                                                        if (item.PM_ACTION == 'RECEIVED') {
                                                            delete itemData['NEW DIFF QTY'];
                                                            delete itemData['NEW QTY TOTAL'];
                                                            itemData['CURRENT RCV QTY'] = item.RECEIVED_QTY || 0;
                                                            itemData['NEW RECV QTY'] = item.PM_COST;
                                                            itemData['NEW RECV TOTAL'] = itemData['CURRENT RCV QTY'] * 1 + item.PM_COST * 1;
                                                            item['UPDATED_ITEMS'] = 'ITEM_STATUS^ACCEPTED,'
                                                        }
                                                    }

                                                    if (item['PO#']) {
                                                        if (item.PM_ACTION) {
                                                            let mapperObject = {}
                                                            let moveOrAddSite = '';
                                                            let receivedStatusData = null;
                                                            if (item.UPDATED_ITEMS) {
                                                                item.UPDATED_ITEMS.split(',').forEach(i => {
                                                                    if (i == 'SCHEDULED_DATE') {
                                                                        mapperObject['Due Date'] = ''
                                                                    }
                                                                    if (i == 'PM_COST') {
                                                                        mapperObject['Cost'] = ''
                                                                    }
                                                                })
                                                            }
                                                            if (item.PM_ACTION == 'RECEIVED') {
                                                                receivedStatusData = 'RECEIVE'
                                                                item.FIRE_ZONE_SECTOR ? (itemData['NEW RECV TOTAL'] < itemData['CURRENT PO QTY'] * 1 ? receivedStatusData = 'PARTIAL RECEIVE' : null) : null
                                                            }
                                                            if (item.PM_ACTION == 'MOVE_SITE' || item.PM_ACTION == 'ADD_SITE' || item.PM_ACTION.indexOf('CANCEL') > -1) {
                                                                ['MOVE_SITE', 'ADD_SITE'].includes(item.PM_ACTION) ? item.PM_ACTION = 'ADD' : null
                                                                moveOrAddSite = item.PM_ACTION
                                                            }
                                                            let UpdateAction = ''
                                                            if (Object.keys(mapperObject).length > 0) {
                                                                UpdateAction = 'UPDATE '
                                                            }
                                                            if (item.UPDATED_ITEMS) {
                                                                itemData["ACTION"] = UpdateAction + Object.keys(mapperObject).join();
                                                            }
                                                            if (moveOrAddSite && moveOrAddSite.length > 0) {
                                                                itemData["ACTION"] = moveOrAddSite
                                                            }
                                                            if (receivedStatusData && receivedStatusData.length > 0) {
                                                                itemData["ACTION"] = receivedStatusData
                                                            }
                                                        } else {
                                                            itemData["ACTION"] = null;
                                                        }
                                                    }

                                                    itemData = {
                                                        ...itemData,
                                                        "QTY": item.QTY,
                                                        "PRICE": item.PRICE,
                                                        "DUE DATE": item.DUE_DATE,
                                                        "VENDOR": item.VENDOR,
                                                        "BUYER NAME": item.BUYER_NAME || null,
                                                        "BUYER ID": item.BUYER_ID || null,
                                                        "MANAGER NAME": item.MANAGER_NAME || null,
                                                        "PO REF": item.PO_REF,
                                                        "Transaction Item Desc": item.TRANSACTION_ITEM_DESC,
                                                        "SHIPTO ID": item.SHIPTOID,
                                                        "ITEM ID": item.ITEM_ID,
                                                        "PROJECT ID": projectID.find(item => item.includes('EXP')) || item.PROJECTID,
                                                        "LOCATION": item.SHIPTOID,
                                                        "COST CENTER": item.COST_CENTER,
                                                        "PRODUCT ID": item.PRODUCT_ID,
                                                        "PM LIST ITEM ID": item.PM_LIST_ITEM_ID
                                                    }

                                                    if (item.FIRE_ZONE_SECTOR) {
                                                        delete itemData['QTY'];
                                                        itemData['SHIPTO ID'] = item.PS_LOCATION_ID;
                                                        itemData['LOCATION'] = item.PS_LOCATION_ID;
                                                        itemData["Transaction Item Desc"] = item.PM_LOCATION_NAME;
                                                    }
                                                    pmListArrays[item.PM_LIST_ID].data.push(itemData)

                                                } else {
                                                    /*let nameVal = null;
                                                    let pmTypeVal = null;
                                                    let vendorNameVal = null;
                                                    if((item.PM_LIST_ID+'').includes(',')) {
                                                        try{
                                                        nameVal = item.NAME_LIST;
                                                        pmTypeVal = item.PMTYPE_LIST;
                                                        vendorNameVal = item.VENDORID_LIST;
                                                    } catch(err) {
                                                        nameVal = item.PO_REF;
                                                        pmTypeVal =  item.PM_TYPE;
                                                        vendorNameVal = item.VENDOR_NAME
                                                        }
                                                    } else {
                                                        nameVal = item.PO_REF;
                                                        vendorNameVal = item.VENDOR_NAME;
                                                        pmTypeVal=item.PM_TYPE;
                                                    }*/

                                                    pmListArrays[item.PM_LIST_ID] = {};
                                                    pmListArrays[item.PM_LIST_ID]['data'] = [];
                                                    pmListArrays[item.PM_LIST_ID]['email'] = item.EMAIL_DISTRO;
                                                    pmListArrays[item.PM_LIST_ID]['managerEmail'] = item.MANAGER_EMAIL;
                                                    pmListArrays[item.PM_LIST_ID]['buyerEmail'] = item.BUYER_EMAIL;
                                                    pmListArrays[item.PM_LIST_ID]['creatorEmail'] = item.CREATOR_EMAIL;
                                                    pmListArrays[item.PM_LIST_ID]['pin'] = item.PM_PIN;
                                                    pmListArrays[item.PM_LIST_ID]['name'] = item.PO_REF;
                                                    pmListArrays[item.PM_LIST_ID]['vendor'] = item.VENDOR_NAME;
                                                    pmListArrays[item.PM_LIST_ID]['pmType'] = item.PM_TYPE;
                                                    /*
                                                                     pmListArrays[item.PM_LIST_ID]['name'] = nameVal;
                                                                     pmListArrays[item.PM_LIST_ID]['vendor'] = vendorNameVal ;
                                                                     pmListArrays[item.PM_LIST_ID]['pmType'] =  pmTypeVal;*/

                                                    let itemData = {};
                                                    // the below object creation is not grouped based on whether a PO# is availabe or not intentionaaly
                                                    // this will form the order in which the excel file for PO# is to be sent.
                                                    // So the keys are framed to match the order. This causing the inconisitency

                                                    if (item['PO#']) {
                                                        itemData["ACTION"] = null;
                                                    }
                                                    itemData["PO BU"] = item.PO_BU;
                                                    (pmListArrays[item.PM_LIST_ID]['pmType'].indexOf('TOWER') > -1 && NNDU_SITES[item.SHIPTOID]) ? itemData['PC BU'] = 'NNDU4' : null
                                                    if (item['PO#']) {
                                                        itemData["PO ID"] = item['PO#'];
                                                        itemData["LINE"] = item.LINE;
                                                        itemData["SCHEDULE"] = item.SCHEDULE;
                                                    }
                                                    if (item.FIRE_ZONE_SECTOR) {
                                                        itemData['CURRENT PO QTY'] = item.PS_COST;
                                                        itemData['NEW DIFF QTY'] = item.DIFF_COST;
                                                        itemData['NEW QTY TOTAL'] = item.NEW_TOTAL_COST;
                                                        (item.PM_ACTION == 'UPDATE') ? item['UPDATED_ITEMS'] = 'PM_COST' : null;
                                                        if (item.PM_ACTION == 'RECEIVED') {
                                                            delete itemData['NEW DIFF QTY'];
                                                            delete itemData['NEW QTY TOTAL'];
                                                            itemData['CURRENT RCV QTY'] = item.RECEIVED_QTY || 0;
                                                            itemData['NEW RECV QTY'] = item.PM_COST;
                                                            itemData['NEW RECV TOTAL'] = itemData['CURRENT RCV QTY'] * 1 + item.PM_COST * 1;
                                                            item['UPDATED_ITEMS'] = 'ITEM_STATUS^ACCEPTED'
                                                        }
                                                    }
                                                    if (item['PO#']) {
                                                        if (item.PM_ACTION) {
                                                            let mapperObject = {}
                                                            let moveOrAddSite = '';
                                                            let receivedStatusData = null;
                                                            if (item.UPDATED_ITEMS) {
                                                                item.UPDATED_ITEMS.split(',').forEach(i => {
                                                                    if (i == 'SCHEDULED_DATE') {
                                                                        mapperObject['Due Date'] = ''
                                                                    }
                                                                    if (i == 'PM_COST') {
                                                                        mapperObject['Cost'] = ''
                                                                    }
                                                                })
                                                            }
                                                            if (item.PM_ACTION == 'RECEIVED') {
                                                                receivedStatusData = 'RECEIVE'
                                                                item.FIRE_ZONE_SECTOR ? (itemData['NEW RECV TOTAL'] < itemData['CURRENT PO QTY'] * 1 ? receivedStatusData = 'PARTIAL RECEIVE' : null) : null
                                                            }
                                                            if (item.PM_ACTION == 'MOVE_SITE' || item.PM_ACTION == 'ADD_SITE' || item.PM_ACTION.indexOf('CANCEL') > -1) {
                                                                ['MOVE_SITE', 'ADD_SITE'].includes(item.PM_ACTION) ? item.PM_ACTION = 'ADD' : null
                                                                moveOrAddSite = item.PM_ACTION
                                                            }
                                                            let UpdateAction = ''
                                                            if (Object.keys(mapperObject).length > 0) {
                                                                UpdateAction = 'UPDATE '
                                                            }
                                                            if (item.UPDATED_ITEMS) {
                                                                itemData["ACTION"] = UpdateAction + Object.keys(mapperObject).join();
                                                            }
                                                            if (moveOrAddSite && moveOrAddSite.length > 0) {
                                                                itemData["ACTION"] = moveOrAddSite
                                                            }
                                                            if (receivedStatusData && receivedStatusData.length > 0) {
                                                                itemData["ACTION"] = receivedStatusData
                                                            }
                                                        } else {
                                                            itemData["ACTION"] = null;
                                                        }
                                                    }

                                                    itemData = {
                                                        ...itemData,
                                                        "QTY": item.QTY,
                                                        "PRICE": item.PRICE,
                                                        "DUE DATE": item.DUE_DATE,
                                                        "VENDOR": item.VENDOR,
                                                        "BUYER NAME": item.BUYER_NAME || null,
                                                        "BUYER ID": item.BUYER_ID || null,
                                                        "MANAGER NAME": item.MANAGER_NAME || null,
                                                        "PO REF": item.PO_REF,
                                                        "Transaction Item Desc": item.TRANSACTION_ITEM_DESC,
                                                        "SHIPTO ID": item.SHIPTOID,
                                                        "ITEM ID": item.ITEM_ID,
                                                        "PROJECT ID": projectID.find(item => item.includes('EXP')) || item.PROJECTID,
                                                        "LOCATION": item.SHIPTOID,
                                                        "COST CENTER": item.COST_CENTER,
                                                        "PRODUCT ID": item.PRODUCT_ID,
                                                        "PM LIST ITEM ID": item.PM_LIST_ITEM_ID
                                                    }

                                                    if (item.FIRE_ZONE_SECTOR) {
                                                        delete itemData['QTY'];
                                                        itemData['SHIPTO ID'] = item.PS_LOCATION_ID;
                                                        itemData['LOCATION'] = item.PS_LOCATION_ID;
                                                        itemData["Transaction Item Desc"] = item.PM_LOCATION_NAME;
                                                    }
                                                    pmListArrays[item.PM_LIST_ID].data.push(itemData)
                                                }
                                            }
                                            logger.info(Object.keys(pmListArrays))
                                            PM_LIST_IDS = Object.keys(pmListArrays);
                                            logger.debug("## CRON ## - Grouped PMListIds are:" + PM_LIST_IDS);
                                        } catch (err) {
                                            err = new error("500", "Not Found", "Something went wrong while parsing the data");
                                            logger.debug("## CRON ## - Error in getting to be Notified PM Lists: " + err);
                                            responseArr.push(err);
                                            output.Error = responseArr;
                                        }
                                        let successPMListIds = [];
                                        let successPMListSites = [];
                                        PM_LIST_IDS.forEach(pmListID => {
                                            logger.info("PMListId:" + pmListID + "has " + pmListArrays[pmListID].data.length + " rows")
                                            logger.debug("## CRON ## - PMListId:" + pmListID + "has " + pmListArrays[pmListID].data.length + " rows");
                                            let receivedSites = pmListArrays[pmListID].data.filter(i => i.ACTION && i.ACTION.indexOf('RECEIVE') > -1)
                                            let remainingSites = pmListArrays[pmListID].data.filter(i => i.ACTION && i.ACTION.indexOf('RECEIVE') == -1)
                                            if (receivedSites.length == 0 && remainingSites.length == 0) {
                                                remainingSites = pmListArrays[pmListID].data
                                            }
                                            let emailType = 'create';
                                            (pmListArrays[pmListID].data && Object.keys(pmListArrays[pmListID].data[0]).includes('ACTION')) ? emailType = "update" : emailType = ""
                                            if (manualParams && manualParams.sendReceiveEmail == 'true') {
                                                remainingSites = []
                                            }
                                            self.sendEmailWithExcelandSmartLink(remainingSites, receivedSites, pmListArrays[pmListID].name, pmListArrays[pmListID].email, pmListArrays[pmListID].managerEmail, pmListArrays[pmListID].buyerEmail, pmListArrays[pmListID].creatorEmail, pmListArrays[pmListID].pin, pmListArrays[pmListID].pmType, pmListArrays[pmListID].vendor, function (data, err) {
                                                if (err) {
                                                    logger.debug("## CRON ## - Email Sending failed for ", pmListID);
                                                    iterationCount = iterationCount + 1;
                                                    err = new error("400", "Not Found", "Email sending failed for " + data.PM_LIST_NAME);
                                                    logger.debug("## CRON ## - Error in getting to be Notified PM Lists: " + err);
                                                    responseArr.push(err);
                                                    output['data'].push({ PM_LIST_NAME: data.PM_LIST_NAME, status: 'Failure' })
                                                    output.Error = responseArr;
                                                }
                                                if (data) {
                                                    successPMListIds.push(pmListID);
                                                    [remainingSites, receivedSites].forEach(siteDataBasedOnAction => {
                                                        if (siteDataBasedOnAction.length > 0) {
                                                            successPMListSites.push(siteDataBasedOnAction)
                                                        }
                                                    })
                                                    output['data'].push({ PM_LIST_NAME: data.PM_LIST_NAME, status: 'Success' })
                                                    iterationCount = iterationCount + 1;
                                                    logger.debug("## CRON ## - Email Sent for ", pmListID);
                                                }
                                                if (manualParams && iterationCount == PM_LIST_IDS.length) {
                                                    if (!manualParams.isDryRunCheck) {
                                                        logger.debug("## CRON ## - DryRun check status ", !manualParams.isDryRunCheck);
                                                        logger.debug("## CRON ## - Updating Notify PO flag");
                                                        self.updateNotifyPOTeamStatusFlag(successPMListIds, successPMListSites, manualParams.sendReceiveEmail);
                                                        go95Result.length ? self.updateGO95PONotifyEmailFlags(go95Result) : null;
                                                    }
                                                    callback(output);
                                                } else {
                                                    if (iterationCount == PM_LIST_IDS.length) {
                                                        self.updateNotifyPOTeamStatusFlag(successPMListIds, successPMListSites)
                                                        go95Result.length ? self.updateGO95PONotifyEmailFlags(go95Result) : null;
                                                    }
                                                }
                                            }, manualParams)
                                        })

                                        if (manualParams && PM_LIST_IDS.length == 0) {
                                            callback({ data: 'No PMLists available', totalViewCount, res: [pmListArrays, go95Result] });
                                        }
                                    }
                                }, { maxRows: totalViewCount + 500 });
                            }
                        });
                    }
                });
            }
        });

    },

    sendEmailWithExcelandSmartLink: function (listData = [], receivedSites = [], name, poEmail, managerEmail = null, buyerCCEmail = null, creatorEmail = null, pin, pmType, vendor, callback, manualParams) {
        let errorDataForEmail = ''
        let nameDataForEmail = ''
        let isOneSiteCategoryEmpty = listData.length == 0 || receivedSites.length == 0;
        [listData, receivedSites].forEach((sitesDiff, index) => {
            if (sitesDiff.length > 0) {
                logger.debug("## CRON ## - converting excel data to buffer")
                let xlsxFile = json2xls(sitesDiff);
                const buff = Buffer.from(xlsxFile, 'binary');
                let base64data = buff.toString('base64');
                let po_bu = sitesDiff[0]['PO BU']
                let isUpdate = sitesDiff[0]["PO ID"] || null;
                let po_id = '';
                if (isUpdate) {
                    po_id = sitesDiff.find(i => i["PO ID"] != null)
                    po_id = po_id["PO ID"]
                }
                let poRequestType = 'issue'
                isUpdate ? poRequestType = 'update the' : poRequestType = 'issue a';
                isUpdate ? isUpdate = 'to be updated' : isUpdate = 'assigned';
                isUpdate ? sitesDiff = sitesDiff.sort((a, b) => (a.LINE < b.LINE) ? -1 : ((a.LINE > b.LINE) ? 1 : 0)) : null
                let email = config.devDistro.emails || poEmail;
                let cc = [managerEmail]
                buyerCCEmail === null || cc.includes(buyerCCEmail) ? null : cc.push(buyerCCEmail)
                creatorEmail === null || cc.includes(creatorEmail) ? null : cc.push(creatorEmail)
                let ccEmail = config.devDistro.emails || cc;
                if (manualParams) {
                    email = manualParams.email || email,
                        ccEmail = manualParams.ccEmail || ccEmail;
                    changeNotifyPOTeamFlag = !manualParams.isDryRunCheck
                }
                logger.info("## CRON ## - Original email is to " + poEmail + ' with cc as ' + ccEmail);
                logger.info("## CRON ## - Sending email to " + email + ' and ' + ccEmail + ' in cc ');
                logger.info("## CRON ## -  Sending email via scheduler for PM_REFERENCE_NAME:" + name + "\n");

                let authHeader = config.app.authHeader;
                let output = {};
                let resArray = new Array();

                var url = config.oneNotificationEmail.url;
                let createMultiPMPO = '';

                let body = {
                    "body": `<p>The following ${pmType}  has been assigned to vendor ${vendor}, and needs a bulk PO assigned</p>
            <p>Please issue a bulk PO ${createMultiPMPO} for this vendor PM request</p>
            
            <table style="border:none;font-weight:bold">
                <tr>
                    <td style="border:none;font-size:medium">***Business Unit:</td><td style="border:none;color:red;font-size:medium;">${po_bu}</td>
                </tr>
                <tr >
                    <td style="border:none;font-size:medium">***Vendor:</td><td style="border:none;color:red;font-size:medium;">${vendor}</td>
                </tr>
                <tr>
                    <td style="border:none;font-size:medium">***PO Reference:</td><td style="border:none;color:red;font-size:medium;">${name}</td>
                </tr>
            </table>
            <p style="color:red;font-size:medium;"><b>***Please don't make any changes the PO Reference Name while creating a PO***</b></p>
            <p style="color:red;font-size:medium;"><b>*** Do not reply to this email ***</b></p>
            <p><br><b>NOTE:</b> Please report any issue to this email distro 
                <a href="mailto:vendorPMSupport@verizon.com?subject=Bulk PO create/update issue for PM  ${name}">vendorPMSupport@verizon.com</a>
            </p>`,
                    "from": "Vendor Portal",
                    "sourceName": "Vendor portal",
                    "transactionId": "Transaction_VP_PMService",
                    "attachments": [{
                        "fileName": name, //(name.includes(',') ? sitesDiff[0]['MANAGER NAME'] : name),
                        "fileIn64Form": base64data,
                        "fileExtension": "xlsx"
                    }],
                    "recipients": [
                        email
                    ],
                    "subject": "Bulk PO request for " + name // (name.includes(',') ? 'multiple PMs' : name)
                }

                if (ccEmail) {
                    body.cc = ccEmail === config.devDistro.emails ? [ccEmail] : ccEmail
                }
                if (po_id.length > 0 && index == 0) {
                    body.body = `<p>The following ${pmType} has been updated by the buyer/manager in IOP. Please update Peoplesoft using the attachment</p>
            <table style="border:none;font-weight:bold">
                <tr >
                    <td style="border:none;font-size:medium">***PO #:</td><td style="border:none;color:red;font-size:medium;">${po_id}</td>
                </tr>
                <tr>
                    <td style="border:none;font-size:medium">***Business Unit:</td><td style="border:none;color:red;font-size:medium;">${po_bu}</td>
                </tr>
                <tr>
                    <td style="border:none;font-size:medium">***PO Reference:</td><td style="border:none;color:red;font-size:medium;">${name}</td>
                </tr>
            </table>
            <p style="color:red;font-size:medium;"><b>*** Do not reply to this email ***</b></p>
            <p><br><b>NOTE:</b> Please report any issue to this email distro 
                <a href="mailto:vendorPMSupport@verizon.com?subject=Bulk PO create/update issue for PM  ${name}">vendorPMSupport@verizon.com</a>
            </p>`
                    body.subject = "Bulk PO Update request for " + po_id
                }

                if (po_id.length > 0 && index == 1) {
                    body.body = `<p>The following ${pmType} bulk PO has sites that have been approved to be received</p>
            <table style="border:none;font-weight:bold">
                <tr >
                    <td style="border:none;font-size:medium">***PO #:</td><td style="border:none;color:red;font-size:medium;">${po_id}</td>
                </tr>
                <tr >
                    <td style="border:none;font-size:medium">***No of Sites to receive:</td><td style="border:none;color:red;font-size:medium;">${sitesDiff.length}</td>
                </tr>
                <tr>
                    <td style="border:none;font-size:medium">***Business Unit:</td><td style="border:none;color:red;font-size:medium;">${po_bu}</td>
                </tr>
                <tr>
                    <td style="border:none;font-size:medium">***PO Reference:</td><td style="border:none;color:red;font-size:medium;">${name}</td>
                </tr>
            </table>
            <p style="color:red;font-size:medium;"><b>*** Do not reply to this email ***</b></p>
            <p><br><b>NOTE:</b> Please report any issue to this email distro 
                <a href="mailto:vendorPMSupport@verizon.com?subject=Bulk PO create/update issue for PM  ${name}">vendorPMSupport@verizon.com</a>
            </p>`
                    body.subject = "Bulk PO Receive request for " + po_id
                }
                if (process.env.NODE_ENV !== "production") {
                    body.subject = 'NON PROD- ' + body.subject
                }

                var args = {
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json",
                        "Authorization": config.oneNotificationEmail.token
                    },
                    data: body
                };

                restClient.post(url, args, function (data) {
                    let resp = JSON.stringify(data);
                    logger.debug("## CRON ## - Email sent" + resp);
                    logger.info('PM  mail sent');
                    isOneSiteCategoryEmpty ? name : name + ' - 2 mails tried to sent'
                    isOneSiteCategoryEmpty ? callback({ 'PM_LIST_NAME': name }, null) : (index == 1 ? callback({ 'PM_LIST_NAME': isOneSiteCategoryEmpty ? name : name + ' - 2 mails tried to sent' }, null) : null)
                }, function (err) {
                    errorDataForEmail += "## CRON ## -  Something went wrong while sending email for " + name
                    logger.debug("## CRON ## -  Something went wrong while sending email for " + name + ' : ' + err);
                    isOneSiteCategoryEmpty ? callback({ 'PM_LIST_NAME': name }, err) : (index == 1 ? callback({ 'PM_LIST_NAME': name }, err) : null)
                });
            }
        })
    },

    sendEmailToNotifyAdmins: function (listData, poData = null, callback) {
        logger.debug("## CRON ## - sendEmailToNotifyAdmins => converting excel data to buffer")
        let attachmentsData = [];
        let refData = '<br><ol>'
        listData.forEach((item, id) => {
            let xlsxFile = json2xls(item);
            let buff = Buffer.from(xlsxFile, 'binary');
            let pmListBase64data = buff.toString('base64');
            refData += '<li>' + item[0]['PO REF'] + '</li>'
            attachmentsData.push({
                "fileName": item[0]['PO REF'] + '-' + id,
                "fileIn64Form": pmListBase64data,
                "fileExtension": "xlsx"
            });
        })
        refData += '</ol>'
        if (poData) {
            let xlsxFile = json2xls(poData);
            let buff = Buffer.from(xlsxFile, 'binary');
            let POBase64data = buff.toString('base64');
            attachmentsData.push({
                "fileName": 'PO Data',
                "fileIn64Form": POBase64data,
                "fileExtension": "xlsx"
            });
        }
        let email = 'VENDORPORTALDEVEMAILS@one.verizon.com';
        logger.debug("## CRON ## - Sending email to ", email)
        let authHeader = config.app.authHeader;
        let output = {};
        let resArray = new Array();

        var url = config.oneNotificationEmail.url;

        let body = {
            "body": `<p>Please refer the below list and attachments for the PMLists are notified today to POTeam</p>` + refData,
            "from": "Vendor Portal",
            "sourceName": "Vendor portal",
            "transactionId": "Transaction_VP_PMService",
            "attachments": attachmentsData,
            "recipients": [
                email
            ],
            "subject": "VP-PM NOTIFICATION JOB STATUS EMAIL"
        }
        if (process.env.NODE_ENV !== "production") {
            body.subject = 'NON PROD- ' + body.subject
        }

        var args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": config.oneNotificationEmail.token
            },
            data: body
        };

        restClient.post(url, args, function (data) {
            let resp = JSON.stringify(data);
            logger.debug("## CRON ## - Email sent" + resp);
            logger.info('PM Notification  mail sent');
            callback({ 'status': 'success' }, null)
        }, function (err) {
            logger.debug("## CRON ## -  Something went wrong while sending status email for " + name + ' : ' + err);
            callback(null, err)
        });
    },

    /**
     * PS POLL Functions
     */
    startPollSchedulerInternally: function () {
        logger.debug("## CRON ## - Starting PMService PS Poll Scheduler");
        try {
            psPollTaskScheduler.start();
            logger.info("Starting PS Poll Scheduler")
        } catch (error) {
            logger.debug("## CRON ## - Something went wrong while starting PS Poll Task Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
        }
    },
    stopPollSchedulerInternally: function (callback) {
        logger.debug("## CRON ## - Stopping PMService PS Poll Scheduler");
        try {
            psPollTaskScheduler.stop();
            psPollTaskScheduler.destroy();
            logger.info("Successfully stopped and destroyed PS Poll scheduler")
            callback ? callback('Successfully stopped PS Poll scheduler', null) : null;
        } catch (error) {
            logger.debug("## CRON ## - Something went wrong while stopping PS Poll Task Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
            callback ? callback(null, err) : null;
        }
    },
    startPollScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Starting PMService PS Poll Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('PSPoll')
        if (status && status == 'scheduled') {
            logger.debug("## CRON ## -  PS Poll Task Scheduler is active ");
            let err = new error('500', 'Internal Server Error', "PS Poll Task Scheduler is active");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Starting PS Poll Task Scheduler ");
                psPollTaskScheduler.start();
                logger.info("Starting PS Poll Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while starting PS Poll Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    stopPollScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Stopping PMService PS Poll Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('PSPoll');
        if (status && status == 'stoped') {
            logger.debug("## CRON ## -  PS Poll Task Scheduler is already in stopped state. ");
            let err = new error('500', 'Internal Server Error', "PS Poll Task Scheduler is already in stopped state");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Stopping PS Poll Task Scheduler ");
                psPollTaskScheduler.stop();
                logger.info("Stopped PS Poll Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while stopping PS Poll Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    getTodaysPOPollData: function (req, res, next, isWeekJob = false, isDiscrepancyReport = false) {
        pmPOTypeRefData.forEach(i => {
            if (i.PO_GROUP == 'PM') {
                PM_ITEM_ID_LIST.includes(i.PO_ITEM_ID) ? null : PM_ITEM_ID_LIST.push(i.PO_ITEM_ID)
            }

            if (i.PO_GROUP == 'REPAIR') {
                REPAIR_ITEM_ID_LIST.includes(i.CHILD_ITEM_ID) ? null : REPAIR_ITEM_ID_LIST.push(i.CHILD_ITEM_ID);
                if (i.PO_TYPE_SUB_CATEGORY == "MATERIAL") {
                    MATERIAL_ITEM_IDS_LIST.includes(i.CHILD_ITEM_ID) ? null : MATERIAL_ITEM_IDS_LIST.push(i.CHILD_ITEM_ID);
                }
            }
        })
        let query = queryFactory.fetchQuery('getToBePolledPMLists');
        var output = {};
        var params = {};
        let self = this;
        let isDryRunCheck = false;
        let poNumFilterList = null
        let pmListIdFilter = null
        let mgrIdFilter = null;
        let pollCount = 3000;

        if (req) {
            isDryRunCheck = req.query.isDryRunCheck
            isDiscrepancyReport = req.query.isDiscrepancyReport || isDiscrepancyReport;
            isWeekJob = req.query.isWeekJob || false;
            poNumFilterList = req.query.poNumList || null
            pmListIdFilter = req.query.pmListId || null;

            isDiscrepancyReport == 'true' ? isDiscrepancyReport = true : (isDiscrepancyReport == 'false' ? isDiscrepancyReport = false : isDiscrepancyReport = false);

            if (isDiscrepancyReport) {
                isWeekJob = 'true';
                isDryRunCheck = 'true';
                mgrIdFilter = req.query.mgrId || 'null';// intentionally kept the value as 'null'
            }

            if (_.isEmpty(isDryRunCheck) || isDryRunCheck == 'undefined' || isDryRunCheck == 'null') {
                var err = new error("400", "Bad Request", "Required param isDryRunCheck cannot be null/undefined");
                output.errors = err;
                return res.status(400).json(output);
            }

            isDryRunCheck ? isDryRunCheck = isDryRunCheck.toLowerCase() : null

            isDryRunCheck == 'true' ? isDryRunCheck = true : (isDryRunCheck == 'false' ? isDryRunCheck = false : isDryRunCheck = true)
            isWeekJob == 'true' ? isWeekJob = true : (isWeekJob == 'false' ? isWeekJob = false : isWeekJob = false)
        }

        let countQuery = 'select count(*) as count from PM_POLL_PO_VIEW ';
        let getGO95NotifyQuery = queryFactory.fetchQuery('getGO95PSEmailNotifyData');
        let go95PMListMapper = {};

        if (isWeekJob) {
            query = query.replace('PM_POLL_PO_VIEW', 'PO_SYNC_VIEW')
            countQuery = countQuery.replace('PM_POLL_PO_VIEW', 'PO_SYNC_VIEW')
        }
        if (poNumFilterList) {
            poNumFilterList = poNumFilterList.split(',').map(i => "'" + i + "'").join(',')
            countQuery += ` where po_num in (${poNumFilterList})`;
            query += ` where po_num in (${poNumFilterList})`
            getGO95NotifyQuery = getGO95NotifyQuery.replace(/GO95_NOTIFYPO_VIEW/gi, (matched) => `GO95_NOTIFYPO_VIEW where po#=${poNumFilterList} `);
        } else {
            if (pmListIdFilter) {
                countQuery += ` where pm_list_id = ${pmListIdFilter}`;
                query += ` where pm_list_id = ${pmListIdFilter}`;
                getGO95NotifyQuery = getGO95NotifyQuery.replace(/GO95_NOTIFYPO_VIEW/gi, (matched) => `GO95_NOTIFYPO_VIEW where pm_list_id=${pmListIdFilter} `);

                if (mgrIdFilter && isWeekJob) {
                    countQuery += ` and manager_id = '${mgrIdFilter}'`;
                    query += ` and manager_id = '${mgrIdFilter}'`;
                }
            } else {
                if (mgrIdFilter && isWeekJob) {
                    countQuery += ` where manager_id = '${mgrIdFilter}'`;
                    query += ` where manager_id = '${mgrIdFilter}'`;
                }
            }
        }

        oraUtil.execute(countQuery, {}, function (err, resultCount, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving count of poll view data");
                logger.debug("## CRON ## - Error retriving count of Poll view data " + err);
                callback ? { data: 'No PMListItems available' } : null
            }
            else {
                pollCount = resultCount[0].COUNT;
                oraUtil.execute(getGO95NotifyQuery, {}, function (go95err, go95Result) {
                    if (go95err) {
                        err = new error("400", "Not Found", "To be Notified PM Lists are not found for go95");
                        logger.debug("## CRON ## - Error in getting to be Notified PM Lists for go95: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                    }
                    else {
                        go95Result = JSON.parse(JSON.stringify(go95Result));
                        if (go95Result.length) {
                            go95PMListMapper = {};
                            go95Result.forEach(i => {
                                let isNotifyTypeRequestExists = ['COST_NOTIFIED', 'RECEIVE_NOTIFIED'].includes(i.ACTIVTY_TRACKER);
                                if (go95PMListMapper[i.PM_LIST_ID]) {
                                    if (isNotifyTypeRequestExists) {
                                        go95PMListMapper[i.PM_LIST_ID]['hasNoPendingPolling'] = false;
                                    }
                                } else {
                                    go95PMListMapper[i.PM_LIST_ID] = {};
                                    go95PMListMapper[i.PM_LIST_ID]['hasNoPendingPolling'] = !isNotifyTypeRequestExists;
                                }
                            })
                            go95Result = go95Result.filter(i => !go95PMListMapper[i.PM_LIST_ID]['hasNoPendingPolling'] && ['COST_NOTIFIED', 'RECEIVE_NOTIFIED'].includes(i.ACTIVTY_TRACKER))
                            go95PMListMapper = {};
                            go95Result = go95Result.map(i => {
                                return {
                                    PM_LIST_ID: i.PM_LIST_ID,
                                    PM_LIST_NAME: i.PO_REF,
                                    PO_BU: i.PO_BU,
                                    PO_NUM: i['PO#'],
                                    PM_LOCATION_NAME: i.PM_LOCATION_NAME,
                                    PM_LOCATION_UNID: null,
                                    PS_LOCATION_ID: i.PS_LOCATION_ID,
                                    PM_ITEM_STATUS: null,
                                    PO_ITEM_ID: i.ITEM_ID,
                                    PO_ITEM_DESCRIPTION: i.PM_TYPE,
                                    PM_COST: i.PM_COST,
                                    MARKET: i.MARKET,
                                    PS_COST: i.PS_COST,
                                    PM_LIST_ITEM_UUID: null,
                                    BUYER_ID: i.BUYER,
                                    EMP_ID: i.BUYER_ID,
                                    EXPENSE_PROJ_ID: i.PROJECTID,
                                    PS_ITEM_ID: i.ITEM_ID,
                                    COST_CENTER: i.COST_CENTER,
                                    PRODUCT_CD: i.PRODUCT_ID,
                                    VENDOR_PSID: i.VENDOR,
                                    NEW_TOTAL_COST: i.NEW_TOTAL_COST,
                                    DIFF_COST: i.DIFF_COST,
                                    FIRE_ZONE_SECTOR: i.FIRE_ZONE_SECTOR,
                                    PM_ACTION: i.PM_ACTION,
                                    RECEIVED_QTY: i.RECEIVED_QTY || 0,
                                    ACTIVTY_TRACKER: i.ACTIVTY_TRACKER,
                                    "SCHEDULE": i.SCHEDULE,
                                    "LINE": i.LINE,
                                }
                            })
                            go95Result.forEach(i => {
                                if (go95PMListMapper[i.PO_NUM]) {
                                    if (go95PMListMapper[i.PO_NUM][i.FIRE_ZONE_SECTOR]) {
                                        go95PMListMapper[i.PO_NUM][i.FIRE_ZONE_SECTOR][i.PM_ACTION] ?
                                            go95PMListMapper[i.PO_NUM][i.FIRE_ZONE_SECTOR][i.PM_ACTION].push(i) :
                                            go95PMListMapper[i.PO_NUM][i.FIRE_ZONE_SECTOR][i.PM_ACTION] = [i];
                                    } else {
                                        go95PMListMapper[i.PO_NUM][i.FIRE_ZONE_SECTOR] = {};
                                        go95PMListMapper[i.PO_NUM][i.FIRE_ZONE_SECTOR][i.PM_ACTION] = [i];
                                    }
                                } else {
                                    go95PMListMapper[i.PO_NUM] = {};
                                    go95PMListMapper[i.PO_NUM][i.FIRE_ZONE_SECTOR] = {};
                                    go95PMListMapper[i.PO_NUM][i.FIRE_ZONE_SECTOR][i.PM_ACTION] = [i];
                                }
                            })
                        } else {
                            go95Result = []
                        }
                        logger.info("## CRON ## - Retrieved data from GO95_NOTIFY_PO_VIEW:" + go95Result.length);
                        oraUtil.execute(query, {}, function (err, result, outbinds, rowsAffected) {
                            logger.debug("## CRON ## -  Getting PMlists that have to be polled")
                            if (err) {
                                logger.debug("## CRON ## -  Error while retriving PMLists that are to be polled")
                            }
                            else {
                                result = JSON.parse(JSON.stringify(result));
                                logger.info("## CRON ## -  Retreived PM Lists ", result.length);
                                let emptyPMlists = {};
                                let emptyPMlistMarketMapper = {};
                                if (result.length > 0 || go95Result.length > 0) {
                                    let po_num_list = [];
                                    let po_bu_list = [];
                                    let market_list = [];
                                    let pmListItems = {};
                                    [...result, ...go95Result].forEach(pmList => {
                                        pmList.PS_ITEM_ID = pmList.PO_ITEM_ID ? pmList.PO_ITEM_ID : pmList.PS_ITEM_ID;
                                        pmList.PM_LIST_NAME = pmList.PM_LIST_NAME.substr(0, 30);
                                        pmList.PM_COST = pmList.PM_COST + ''.trim();
                                        pmList.PM_COST = pmList.PM_COST * 1 + '';

                                        if (pmList.PO_NUM && pmList.PS_LOCATION_ID) {
                                            po_num_list.push(pmList.PO_NUM);
                                            po_bu_list.push(pmList.PO_BU);
                                            (pmList.MARKET.length > 0 && market_list.includes(pmList.MARKET)) ? null : market_list.push(pmList.MARKET);

                                            if (pmListItems[pmList.PO_NUM]) {
                                                pmListItems[pmList.PO_NUM]['data'] = 0;

                                                if (pmListItems[pmList.PO_NUM]['sitesList'] &&
                                                    pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID] &&
                                                    pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID][pmList.PS_ITEM_ID]) {

                                                    pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID][pmList.PS_ITEM_ID]
                                                        .push({
                                                            "name": pmList.PM_LIST_NAME,
                                                            "siteName": pmList.PM_LOCATION_NAME + ''.toUpperCase(),
                                                            "po_item_description": pmList.PO_ITEM_DESCRIPTION || null,
                                                            "cost": pmList.PM_COST, "uuid": pmList.PM_LIST_ITEM_UUID, "isPolled": false,
                                                            "unid": pmList.PM_LOCATION_UNID, "status": pmList.PM_ITEM_STATUS || null
                                                        });

                                                } else {
                                                    pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID] ?
                                                        pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID][pmList.PS_ITEM_ID] = {} :
                                                        pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID] = {};

                                                    pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID][pmList.PS_ITEM_ID] = [{
                                                        "name": pmList.PM_LIST_NAME,
                                                        "siteName": pmList.PM_LOCATION_NAME + ''.toUpperCase(),
                                                        "po_item_description": pmList.PO_ITEM_DESCRIPTION || null,
                                                        "cost": pmList.PM_COST, "uuid": pmList.PM_LIST_ITEM_UUID, "isPolled": false,
                                                        "unid": pmList.PM_LOCATION_UNID, "status": pmList.PM_ITEM_STATUS || null
                                                    }];
                                                }
                                            } else {
                                                pmListItems[pmList.PO_NUM] = {};
                                                pmListItems[pmList.PO_NUM]['sitesList'] = {};
                                                pmListItems[pmList.PO_NUM]['data'] = 0;
                                                pmListItems[pmList.PO_NUM]['po_bu'] = pmList.PO_BU;
                                                pmListItems[pmList.PO_NUM]['market'] = pmList.MARKET;
                                                pmListItems[pmList.PO_NUM]["po_item_description"] = pmList.PO_ITEM_DESCRIPTION || null;
                                                pmListItems[pmList.PO_NUM]['pm_ref_name'] = pmList.PM_LIST_NAME;
                                                pmListItems[pmList.PO_NUM]['pmListId'] = pmList.PM_LIST_ID;
                                                pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID] = {};
                                                pmListItems[pmList.PO_NUM]['sitesList'][pmList.PS_LOCATION_ID][pmList.PS_ITEM_ID] = [{
                                                    "name": pmList.PM_LIST_NAME, "po_item_description": pmList.PO_ITEM_DESCRIPTION || null,
                                                    "siteName": pmList.PM_LOCATION_NAME + ''.toUpperCase(),
                                                    "cost": pmList.PM_COST, "uuid": pmList.PM_LIST_ITEM_UUID, "isPolled": false,
                                                    "unid": pmList.PM_LOCATION_UNID, "status": pmList.PM_ITEM_STATUS || null
                                                }];
                                            }
                                        } else {
                                            pmList.EXPENSE_PROJ_ID = pmList.EXPENSE_PROJ_ID.split(' ').find(ex => ex.indexOf('EXP0') == 0)
                                            if (!emptyPMlists[pmList.PM_LIST_NAME]) {
                                                emptyPMlists[pmList.PM_LIST_NAME] = {
                                                    data: [],
                                                    PM_LIST_STATUS: 'PENDING',
                                                    PO_ID: null,
                                                    PO_DATE: null,
                                                    PO_STATUS: null,
                                                    PM_LIST_ID: pmList.PM_LIST_ID
                                                }
                                                emptyPMlistMarketMapper[pmList.MARKET] ? emptyPMlistMarketMapper[pmList.MARKET].push({
                                                    'NAME': pmList.PM_LIST_NAME, 'PO_BU': pmList.PO_BU,
                                                }) : emptyPMlistMarketMapper[pmList.MARKET] = [{
                                                    'NAME': pmList.PM_LIST_NAME, 'PO_BU': pmList.PO_BU,
                                                }]
                                            }
                                            emptyPMlists[pmList.PM_LIST_NAME].data.push({
                                                PO_BU: pmList.PO_BU,
                                                PM_LIST_ID: pmList.PM_LIST_ID,
                                                PM_LIST_STATUS: 'PENDING',
                                                PO_ID: null,
                                                PO_DATE: null,
                                                PO_STATUS: null,
                                                BUYER_EMP_ID: pmList.EMP_ID,
                                                BUYER_ID: pmList.BUYER_ID,
                                                EXPENSE_PROJ_ID: pmList.EXPENSE_PROJ_ID,
                                                PS_ITEM_ID: pmList.PS_ITEM_ID,
                                                COST_CENTER: pmList.COST_CENTER,
                                                LOCATION_ID: pmList.PS_LOCATION_ID,
                                                PRODUCT_CD: pmList.PRODUCT_CD,
                                                VENDOR_PSID: pmList.VENDOR_PSID * 1,
                                                PM_COST: pmList.PM_COST,
                                                UUID: pmList.PM_LIST_ITEM_UUID,
                                                PO_ITEM_ID: pmList.PO_ITEM_ID,
                                                MARKET: pmList.MARKET,
                                                PO_ITEM_DESCRIPTION: pmList.PO_ITEM_DESCRIPTION || null,
                                                IS_POLLED: false
                                            });
                                        }
                                    })
                                    if (isWeekJob) {
                                        emptyPMlists = {};
                                        emptyPMlistMarketMapper = {};
                                    }
                                    po_ref_list = Object.keys(emptyPMlists);

                                    let uniqueArray = [];
                                    logger.info("==========", market_list)

                                    Object.values(emptyPMlists).forEach(item => {
                                        item = item.data[0];
                                        try {
                                            po_bu_list.push(item.PO_BU)
                                            market_list.push(item.MARKET);
                                        } catch (error) {
                                            throw error
                                        }

                                    });

                                    if (po_bu_list.length == 0) {
                                        logger.debug("## CRON ## -  Empty PO_BU data retreived");
                                        res ? res.status(500).send({ data: "Empty PO_BU  data retreived" }) : logger.info("Empty PO_BU data retreived");
                                    }
                                    // po_bu_list.push(...Object.values(emptyPMlists))

                                    for (i = 0; i < po_bu_list.length; i++) {
                                        if (uniqueArray.indexOf(po_bu_list[i]) === -1) {
                                            uniqueArray.push(po_bu_list[i]);
                                        }
                                    }
                                    po_bu_list = uniqueArray;

                                    uniqueArray = [];
                                    for (i = 0; i < po_num_list.length; i++) {
                                        if (uniqueArray.indexOf(po_num_list[i]) === -1) {
                                            uniqueArray.push(po_num_list[i]);
                                        }
                                    }
                                    po_num_list = uniqueArray;

                                    uniqueArray = [];
                                    for (i = 0; i < market_list.length; i++) {
                                        if (uniqueArray.indexOf(market_list[i]) === -1) {
                                            uniqueArray.push(market_list[i]);
                                        }
                                    }
                                    market_list = uniqueArray;
                                    logger.info("Available markets are", market_list)

                                    let temp_po_numlist = [];
                                    let temp_po_bu_list = [];
                                    let temp_po_ref_list = [];

                                    let markets_loop_count = 0;
                                    let temp_pm_list_items_obj = {};
                                    let polingErrorsList = {};

                                    let outputResponse = {};
                                    logger.info("No of po_bus", po_bu_list.length, po_bu_list)
                                    logger.info("No of markets", market_list.length, market_list)

                                    for (let market_count = 0; market_count < market_list.length; market_count++) {
                                        let market = market_list[market_count]
                                        temp_po_numlist = [];
                                        temp_po_bu_list = [];
                                        temp_po_ref_list = [];
                                        logger.info("Current market is ", market);

                                        Object.keys(pmListItems).forEach(po_num => {
                                            temp_pm_list_items_obj[pmListItems[po_num]['market']] ?
                                                temp_pm_list_items_obj[pmListItems[po_num]['market']][po_num] = pmListItems[po_num] :
                                                temp_pm_list_items_obj[pmListItems[po_num]['market']] = {};

                                            temp_pm_list_items_obj[pmListItems[po_num]['market']][po_num] = pmListItems[po_num];

                                            if (pmListItems[po_num]['market'] == market) {
                                                temp_po_numlist.push(po_num);
                                                temp_po_bu_list.includes(pmListItems[po_num]['po_bu']) ? null : temp_po_bu_list.push(pmListItems[po_num]['po_bu'])
                                            }
                                        })

                                        if (emptyPMlistMarketMapper[market]) {
                                            emptyPMlistMarketMapper[market].forEach(emptyPMList => {
                                                temp_po_ref_list.push(emptyPMList.NAME);
                                                temp_po_bu_list.includes(emptyPMList.PO_BU) ? null : temp_po_bu_list.push(emptyPMList.PO_BU);
                                            })
                                        }

                                        self.getPollDataFromPS([...temp_po_bu_list], [...temp_po_numlist], temp_pm_list_items_obj[market] || {}, res, function (data, err) {
                                            logger.info("market", market, 'pos', 'peopleSoftdata', data.length);
                                            if (err) {
                                                markets_loop_count += 1;
                                                logger.debug("## CRON ## -  Something went wrong while getting ps poll data", err);
                                                logger.info(err + '');
                                                if (res) {
                                                    polingErrorsList[market] = err
                                                    markets_loop_count == market_list.length ? res.status(500).send({ polingErrorsList }) : null;
                                                }
                                            } else {
                                                if (!isDiscrepancyReport) {
                                                    self.insertPolledDataToPSTable(data, { pmListItems: temp_pm_list_items_obj[market] || {}, go95PMListMapper }, emptyPMlists, isDryRunCheck, function (errPoll, dataPoll) {
                                                        markets_loop_count += 1;
                                                        if (errPoll) {
                                                            logger.debug("## CRON ## - Something went wrong while inserted polled data to DB", errPoll);
                                                            logger.info(errPoll + '');
                                                            if (res) {
                                                                polingErrorsList[market] = errPoll
                                                                markets_loop_count == market_list.length ? res.status(500).send({ polingErrorsList }) : null;
                                                            }
                                                        } else {
                                                            logger.debug(dataPoll + ' while inserting data to PS table');
                                                            logger.info(dataPoll + ' while inserting data to PS table');
                                                            outputResponse[market] = dataPoll;
                                                            if (res) {
                                                                markets_loop_count == market_list.length ? res.status(200).send({ result: outputResponse }) : null;
                                                            }
                                                        }
                                                    });
                                                } else {
                                                    self.generateDiscrepancyReport({ pmListItems: temp_pm_list_items_obj[market], go95PMListMapper }, data, isDryRunCheck, function (errReport, discrepancyReport) {
                                                        markets_loop_count += 1;
                                                        markets_loop_count == market_list.length ?
                                                            res.status(200).json({ discrepancyReport, vpData: { pmListItems: temp_pm_list_items_obj[market], go95PMListMapper }, errReport }) : null
                                                    })
                                                }
                                            }
                                        }, [...temp_po_ref_list])
                                    }
                                } else {
                                    logger.debug("## CRON ## -  Retreived 0 PM Lists ");
                                    res ? res.status(200).send({ data: "No items to Poll data", go95PMListMapper }) : logger.info("No items to Poll data");
                                }
                            }
                        }, { maxRows: pollCount + 500 });
                    }
                });
            }
        });
    },
    insertPolledDataToPSTable: function (data, mapper, emptyPMlists = {}, dryRunCheck = null, callback) {
        var self = this;
        let params = {};
        let mappingObject = mapper.pmListItems;
        let go95PMListMapper = mapper.go95PMListMapper;
        let query = queryFactory.fetchQuery('insertPollDataToPSTable')
        let [PM_LIST_ID, PM_LOCATION_NAME, PS_LOCATION_ID, PM_ITEM_UNID, PM_COST, PRICE, LINE, EXPENSE_PROJ_ID,
            SCHEDULE, ITEM_LINE_STATUS, LINE_SCH_MATCH_STATUS, LINE_RECV_STATUS, UUID, PM_ITEM_START_DATE, PM_ITEM_DUE_DATE, RECEIVED_QTY, PM_ITEM_STATUS, UPDATE_ACTION, LAST_UPDATED_BY] =
            [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []]
        logger.info("## CRON ## - mapping polled data to insert into DB");
        let inclCount = 0, excCount = 0;
        data.forEach(item => {
            let isMaterialSite = false;
            item["PO Qty"] = item['PO Qty'].trim()
            item["PO Qty"] = item["PO Qty"] * 1;
            item["PO Qty"] = item["PO Qty"] + ''

            item["Price"] = item['Price'].trim()
            item["Price"] = item["Price"] * 1;
            item["Price"] = item["Price"] + ''

            // if(item['PO ItemId'] == 'EXP-PLNT-EQPT-CELL') {
            if (MATERIAL_ITEM_IDS_LIST.includes(item['PO ItemId']) && ((item["Price"] * 1) > (item["PO Qty"] * 1))) {
                isMaterialSite = true
                let temp = item["Price"];
                item["Price"] = item["PO Qty"];
                item["PO Qty"] = temp;
            }

            // if([ "EXP-RPR-GEN-CELL", "EXP-PLNT-EQPT-CELL", "EXP-FUEL-GENERATOR", "EXP-RPR-HVAC-CELL"].includes(item['PO ItemId'])) {
            if (REPAIR_ITEM_ID_LIST.includes(item['PO ItemId'])) {
                item["Transaction Item Descr"] = item["Transaction Item Descr"].includes('^') ? item["Transaction Item Descr"].split('^')[0] : null
            }

            let merch_amt = item['Merchandise Amt'].trim()
            merch_amt = merch_amt * 1;
            merch_amt = '' + merch_amt;//EXP-PLNT-EQPT-CELL
            item['Merchandise Amt'] = merch_amt;
            mappingObject[item['PO ID']] ? mappingObject[item['PO ID']]['po_status'] = poStatusMapper[item['PO Status']] || '' : null;

            if (Object.keys(mappingObject).includes(item['PO ID'])) {
                if (Object.keys(mappingObject[item['PO ID']]['sitesList']).includes(item["Location"]) &&
                    Object.keys(mappingObject[item['PO ID']]['sitesList'][item["Location"]]).includes(item["PO ItemId"])
                ) {
                    let sitesFilteredList = mappingObject[item['PO ID']]['sitesList'][item["Location"]][item['PO ItemId']]
                    let filteredSite = null;
                    if (item['PO ItemId'] == 'EXP-TWRINSP-CELL' && (item['Transaction Item Descr'].toUpperCase().includes('TEIR') || item['Transaction Item Descr'].toUpperCase().includes('TIER')) && Object.keys(go95PMListMapper).length) {

                        let tierNo = item['Transaction Item Descr'].split(' ');
                        tierNo = tierNo[tierNo.length - 1]
                        if (Object.keys(go95PMListMapper).includes(item['PO ID']) && Object.keys(go95PMListMapper[item['PO ID']]).includes(tierNo)) {
                            let costUpdated = false;
                            let receiveMatched = false;

                            if (go95PMListMapper[item['PO ID']][tierNo]['UPDATE']) {
                                let rowData = go95PMListMapper[item['PO ID']][tierNo]['UPDATE'][0];
                                if (rowData['PS_COST'] * 1 + rowData['DIFF_COST'] * 1 == merch_amt * 1) {
                                    go95PMListMapper[item['PO ID']][tierNo]['NEW_UPDATED_COST'] = merch_amt;
                                    go95PMListMapper[item['PO ID']][tierNo]['IS_VALID_UPDATE'] = true

                                } else {
                                    ('IS_VALID_UPDATE' in go95PMListMapper[item['PO ID']][tierNo] && go95PMListMapper[item['PO ID']][tierNo]['IS_VALID_UPDATE'])
                                        ? null :
                                        go95PMListMapper[item['PO ID']][tierNo]['IS_VALID_UPDATE'] = false
                                }
                            }

                            if (go95PMListMapper[item['PO ID']][tierNo]['RECEIVED']) {
                                let rowData = go95PMListMapper[item['PO ID']][tierNo]['RECEIVED'][0];

                                if (rowData['RECEIVED_QTY'] + rowData['PM_COST'] == item['Recv Qty']) {
                                    go95PMListMapper[item['PO ID']][tierNo]['NEW_UPDATED_RECV_QTY'] = item['Recv Qty'];
                                    go95PMListMapper[item['PO ID']][tierNo]['IS_VALID_RECEIVE'] = true
                                } else {
                                    ('IS_VALID_RECEIVE' in go95PMListMapper[item['PO ID']][tierNo] && go95PMListMapper[item['PO ID']][tierNo]['IS_VALID_RECEIVE'])
                                        ? null : go95PMListMapper[item['PO ID']][tierNo]['IS_VALID_RECEIVE'] = false
                                }
                            }


                            let rowData = go95PMListMapper[item['PO ID']][tierNo]['UPDATE'] ?
                                go95PMListMapper[item['PO ID']][tierNo]['UPDATE'][0] :
                                (go95PMListMapper[item['PO ID']][tierNo]['RECEIVED'] ?
                                    go95PMListMapper[item['PO ID']][tierNo]['RECEIVED'][0] : null);
                            let itemStatus = rowData['PM_ITEM_STATUS'];
                            if (item['Ln Status'] == 'A' && item['Recv Qty'] && item['Matched Qty'] == null && item['Recv Status'] == 'R' && item['Sched Match Status'] == 'N') {
                                itemStatus = 'RECEIVED'
                            }
                            if (item['Ln Status'] == 'A' && item['Sched Match Status'] == 'M') {
                                itemStatus = 'INVOICED'
                            }
                            if (item['Ln Status'] == 'C' && item['Sched Match Status'] == 'M') {
                                itemStatus = 'CLOSED'
                            }
                            if (item['Ln Status'] == 'X') {
                                itemStatus = 'CANCELLED'
                            }
                            go95PMListMapper[item['PO ID']][tierNo]['PM_ITEM_STATUS'] = itemStatus;

                        }
                    }
                    if (sitesFilteredList.length > 1) {
                        filteredSite = sitesFilteredList.find((i, ind) => {
                            let isMaterialItem = (isMaterialSite && mappingObject[item['PO ID']]['sitesList'][item["Location"]][item['PO ItemId']][ind]['po_item_description'] == 'MATERIAL')
                            if ([item["PO Qty"] + '', item["Price"] + '', merch_amt].includes(i.cost + '') && !i.isPolled) {
                                if (isMaterialSite) {
                                    if (i['po_item_description'] == 'MATERIAL') {
                                        mappingObject[item['PO ID']]['sitesList'][item["Location"]][item['PO ItemId']][ind]['isPolled'] = true
                                        return true;
                                    } else {
                                        return false
                                    }
                                } else {
                                    mappingObject[item['PO ID']]['sitesList'][item["Location"]][item['PO ItemId']][ind]['isPolled'] = true
                                    return true;
                                }
                            } else {
                                return false
                            }
                        })
                    } else {
                        filteredSite = sitesFilteredList[0]
                    }
                    (item['PO ItemId'] == 'EXP-TWRINSP-CELL' && (item['Transaction Item Descr'].toUpperCase().includes('TEIR') || item['Transaction Item Descr'].toUpperCase().includes('TIER'))) ? filteredSite = null : null
                    if (filteredSite) {
                        inclCount = inclCount + 1;
                        PM_LIST_ID.push(mappingObject[item['PO ID']]['pmListId']);
                        PM_LOCATION_NAME.push(item["Transaction Item Descr"]);
                        PS_LOCATION_ID.push(item["Location"]);
                        PM_ITEM_UNID.push(null);
                        PM_COST.push(item["PO Qty"] + '');
                        PRICE.push(item['Price'] + '');
                        LINE.push(item['Line'] + '');
                        SCHEDULE.push(item['Sched'] + '');
                        ITEM_LINE_STATUS.push(item['Ln Status']);
                        LINE_SCH_MATCH_STATUS.push(item['Sched Match Status']);
                        LINE_RECV_STATUS.push(item['Recv Status']);
                        PM_ITEM_START_DATE.push(null);
                        PM_ITEM_DUE_DATE.push(moment(item['Due Date']).format('DD/MM/YYYY'));
                        let itemStatus = filteredSite["status"] == 'DRAFT' ? 'PENDING' : filteredSite["status"];
                        if (item['Ln Status'] == 'A' && item['Recv Qty'] && item['Matched Qty'] == null && item['Recv Status'] == 'R' && item['Sched Match Status'] == 'N') {
                            itemStatus = 'RECEIVED'
                        }
                        if (item['Ln Status'] == 'A' && item['Sched Match Status'] == 'M') {
                            itemStatus = 'INVOICED'
                        }
                        if (item['Ln Status'] == 'C' && item['Sched Match Status'] == 'M') {
                            itemStatus = 'CLOSED'
                        }
                        if (item['Ln Status'] == 'X') {
                            itemStatus = 'CANCELLED'
                        }
                        RECEIVED_QTY.push(item['Recv Qty'] ? item['Recv Qty'] + '' : '0')
                        PM_ITEM_STATUS.push(itemStatus);
                        UPDATE_ACTION.push(null);
                        LAST_UPDATED_BY.push('SYSTEM_UPDATE');
                        UUID.push(filteredSite.uuid)
                        mappingObject[item['PO ID']]['data'] = mappingObject[item['PO ID']]['data'] + 1
                    }
                }
                mappingObject[item['PO ID']]['po_date'] = moment(item['PO Date']).format('DD/MM/YYYY');
                mappingObject[item['PO ID']]['po_status'] = poStatusMapper[item['PO Status']] || ''
            } else {
                let pmLisData = emptyPMlists[item['PO Reference']];
                pmLisData ? emptyPMlists[item['PO Reference']]['PO_STATUS'] = poStatusMapper[item['PO Status']] || '' : null;
                let filteredPMlistItem = pmLisData.data.find((i, ind) => {
                    if ((i.PS_ITEM_ID == item['PO ItemId']) && (item["Location"] == i.LOCATION_ID || item['PO ItemId'] == 'EXP-TWRINSP-CELL') && [item["PO Qty"] + '', item["Price"] + '', merch_amt].includes('' + i.PM_COST) && !i.IS_POLLED) {
                        if (isMaterialSite) {
                            if (i['PO_ITEM_DESCRIPTION'] == 'MATERIAL') {
                                emptyPMlists[item['PO Reference']].data[ind]['IS_POLLED'] = true
                                return true;
                            } else {
                                return false
                            }
                        } else {
                            emptyPMlists[item['PO Reference']].data[ind]['IS_POLLED'] = true
                            return true;
                        }
                    } else {
                        return false
                    }
                })

                if (filteredPMlistItem) {
                    let siteData = filteredPMlistItem
                    excCount = excCount + 1;
                    let poRef = emptyPMlists[item['PO Reference']]; // useless??
                    PM_LIST_ID.push(siteData['PM_LIST_ID']); //new code
                    PM_LOCATION_NAME.push(item["Transaction Item Descr"]);
                    PS_LOCATION_ID.push(item["Location"]);
                    PM_ITEM_UNID.push(null);
                    PM_COST.push(item["PO Qty"] + '');
                    PRICE.push(item['Price'] + '');
                    LINE.push(item['Line'] + '');
                    SCHEDULE.push(item['Sched'] + '');
                    ITEM_LINE_STATUS.push(item['Ln Status']);
                    LINE_RECV_STATUS.push(item['Recv Status']);
                    LINE_SCH_MATCH_STATUS.push(item['Sched Match Status']);
                    PM_ITEM_START_DATE.push(null);
                    PM_ITEM_DUE_DATE.push(moment(item['Due Date']).format('DD/MM/YYYY'));
                    RECEIVED_QTY.push(item['Recv Qty'] ? item['Recv Qty'] + '' : '0');
                    let itemStatus = 'PENDING';
                    if (item['Ln Status'] == 'A' && item['Recv Qty'] && item['Matched Qty'] == null && item['Recv Status'] == 'R' && item['Sched Match Status'] == 'N') {
                        itemStatus = 'RECEIVED'
                    }
                    if (item['Ln Status'] == 'A' && item['Sched Match Status'] == 'M') {
                        itemStatus = 'INVOICED'
                    }
                    if (item['Ln Status'] == 'C' && item['Sched Match Status'] == 'M') {
                        itemStatus = 'CLOSED'
                    }
                    if (item['Ln Status'] == 'X') {
                        itemStatus = 'CANCELLED'
                    }
                    PM_ITEM_STATUS.push(itemStatus);
                    UPDATE_ACTION.push(null);
                    LAST_UPDATED_BY.push('SYSTEM_UPDATE');
                    //new code
                    UUID.push(siteData['UUID'])

                    emptyPMlists[item['PO Reference']]['PO_ID'] = item['PO ID'];
                    emptyPMlists[item['PO Reference']]['PO_DATE'] = moment(item['PO Date']).format('DD/MM/YYYY');
                    emptyPMlists[item['PO Reference']]['PO_STATUS'] = poStatusMapper[item['PO Status']] || ''
                }
            }
        })

        PM_LIST_ID = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: PM_LIST_ID };
        PM_LOCATION_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_NAME };
        PS_LOCATION_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PS_LOCATION_ID };
        PM_ITEM_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_UNID };
        PM_COST = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_COST };
        PRICE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PRICE };
        LINE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE };
        SCHEDULE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SCHEDULE };
        ITEM_LINE_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ITEM_LINE_STATUS };
        LINE_SCH_MATCH_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE_SCH_MATCH_STATUS };
        LINE_RECV_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE_RECV_STATUS };
        PM_ITEM_START_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_START_DATE };
        PM_ITEM_DUE_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_DUE_DATE };
        RECEIVED_QTY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: RECEIVED_QTY };
        PM_ITEM_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_STATUS };
        UPDATE_ACTION = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: UPDATE_ACTION };
        LAST_UPDATED_BY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LAST_UPDATED_BY };

        UUID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: UUID };

        params = {
            PM_LIST_ID, PM_LOCATION_NAME, PS_LOCATION_ID, PM_ITEM_UNID, PM_COST, PRICE, LINE,
            SCHEDULE, ITEM_LINE_STATUS, LINE_SCH_MATCH_STATUS, LINE_RECV_STATUS, PM_ITEM_START_DATE, PM_ITEM_DUE_DATE, RECEIVED_QTY, PM_ITEM_STATUS, UPDATE_ACTION, LAST_UPDATED_BY,
            PM_LIST_ITEM_UUID: UUID, ITEMCOUNT: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: PM_LIST_ID.val.length },
            RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
        };

        let poPMLists = {}
        Object.keys(mappingObject).forEach(i => {
            logger.info("=================", i, mappingObject[i]['po_bu'], mappingObject[i].po_status, mappingObject[i].pmListId)
            poPMLists[mappingObject[i].pm_ref_name] = {
                PO_ID: i,
                PO_BU: mappingObject[i]['po_bu'],
                PM_LIST_ID: mappingObject[i]['pmListId'],
                PO_DATE: mappingObject[i]['po_date'],
                PO_STATUS: mappingObject[i]['po_status'] || '',
                PM_LIST_STATUS: null,
                PO_ITEM_DESCRIPTION: mappingObject[i]['po_item_description']
            }
        })

        if (dryRunCheck) {
            let loopArr = [];
            Object.keys(go95PMListMapper).forEach(po => {
                Object.keys(go95PMListMapper[po]).forEach(tier => {
                    if (go95PMListMapper[po][tier]['IS_VALID_UPDATE']) {
                        let row = go95PMListMapper[po][tier]['UPDATE'][0]
                        loopArr.push({
                            PM_LIST_ID: row.PM_LIST_ID,
                            PO_NUM: row.PO_NUM,
                            TYPE: 'UPDATE',
                            PM_COST: go95PMListMapper[po][tier]['NEW_UPDATED_COST'],
                            RECV_COST: null,
                            TIER: tier,
                            LINE: row.LINE
                        })
                    }
                    if (go95PMListMapper[po][tier]['IS_VALID_RECEIVE']) {
                        let row = go95PMListMapper[po][tier]['RECEIVED'][0]
                        loopArr.push({
                            PM_LIST_ID: row.PM_LIST_ID,
                            PO_NUM: row.PO_NUM,
                            TYPE: 'RECEIVE',
                            PM_COST: null,
                            RECV_COST: go95PMListMapper[po][tier]['NEW_UPDATED_RECV_QTY'],
                            TIER: tier,
                            LINE: row.LINE
                        })
                    }
                })
            })
            Object.keys(emptyPMlists).forEach(i => {
                if ((i.includes('GO95') || emptyPMlists[i].data[0].PO_ITEM_DESCRIPTION == 'GO95') && emptyPMlists[i].PO_ID) {
                    loopArr.push({
                        PM_LIST_ID: emptyPMlists[i].data ? emptyPMlists[i].data[0].PM_LIST_ID : emptyPMlists[i]['PM_LIST_ID'],
                        PO_NUM: emptyPMlists[i].PO_ID,
                        TYPE: 'NEW',
                        PM_COST: null,
                        RECV_COST: null,
                        TIER: null,
                        LINE: null
                    })
                }
            })
            callback(null, { loopArr, params, go95PMListMapper, mappingObject, pmListUpdateObj: { emptyPMlists, poPMLists } })
        } else {
            if (params.PM_LIST_ID.val.length == 0 && Object.keys(go95PMListMapper).length) {
                self.updateFlagsandStatusForGO95List(go95PMListMapper, emptyPMlists, function (err, go95SyncResult) {
                    err ? callback(err, null) : callback(null, go95SyncResult)
                })
            } else {
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {

                    if (err || (outbinds && outbinds.RESULT_MSG && outbinds.RESULT_MSG.indexOf('failed') > -1)) {
                        let errorList = (err + '').split('\n');
                        let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20003') || errorDetails.includes('ORA-20002')))
                        errorData ? (errorData = errorData.split(':')[2]) : errorData = err;
                        err = new error("400", "Something went wrong while inserting PS data.", "" + errorData);
                        logger.debug("## CRON ## - Error in inserting PM List: " + err);
                        logger.info(data.length, inclCount, excCount)
                        callback(err, null)
                    }
                    else {
                        // oraUtil.execute('commit', {});
                        logger.debug("## CRON ## - SuccessFully Inserted Poll Data: " + outbinds);
                        let params = {}
                        let po_num = [];
                        let po_bu = [];
                        let pmListId = [];
                        let po_date = [];
                        let po_status = [];

                        logger.debug("## CRON ## - sendEmail To Notify Polling Status")
                        let attachmentsData = [];
                        let refData = '';
                        if (Object.keys(mappingObject).length > 0) {
                            refData = '<br><p>PMLists with PO <ol>'
                            Object.keys(mappingObject).forEach(i => {
                                let item = mappingObject[i]
                                if (item.data) {
                                    refData += '<li style="color: green">' + item['pm_ref_name'] + ' (' + i + ' )' + '</li>'
                                } else {
                                    refData += '<li style="color: red">' + item['pm_ref_name'] + ' (' + i + ' ) = No matching sites found -' + item['pmListId'] + '</li>'
                                }
                            })
                            refData += '</ol>';
                        }

                        if (Object.keys(emptyPMlists).length > 0) {
                            refData += '<br><p>PMLists without PO <ol>'

                            Object.keys(emptyPMlists).forEach(i => {
                                let item = emptyPMlists[i]
                                if (item.PO_ID) {
                                    refData += '<li style="color: green">' + i + ' (' + item.PO_ID + ' )' + '</li>'
                                } else {
                                    refData += '<li style="color: red">' + i + ' - no po with pmListName found' + '</li>'
                                }
                            })
                            refData += '</ol>'
                        }


                        let poNumAvailable = false;

                        emptyPMlists = { ...emptyPMlists, ...poPMLists }
                        Object.values(emptyPMlists).forEach(item => {
                            if (item.PO_ID && !poNumAvailable) {
                                poNumAvailable = true
                            }
                        })
                        let email = 'VENDORPORTALDEVEMAILS@one.verizon.com';
                        logger.debug("## CRON ## - Sending email to ", email)
                        let authHeader = config.app.authHeader;
                        let output = {};
                        let resArray = new Array();

                        var url = config.oneNotificationEmail.url;

                        let body = {
                            "body": `<p>Please refer the below list for the PMLists are polled today </p><p> Green refers as success, Red refers as failure</p>` + refData,
                            "from": "Vendor Portal",
                            "sourceName": "Vendor portal",
                            "transactionId": "Transaction_VP_PMService",
                            "attachments": attachmentsData,
                            "recipients": [
                                email
                            ],
                            "subject": "VP-PM POLL JOB STATUS EMAIL"
                        }

                        if (process.env.NODE_ENV !== "production") {
                            body.subject = 'NON PROD- ' + body.subject
                        }

                        var args = {
                            headers: {
                                "Accept": "application/json",
                                "Content-Type": "application/json",
                                "Authorization": config.oneNotificationEmail.token
                            },
                            data: body
                        };

                        self.triggerAutoAcceptFlow(function (trigData, trigErr) {
                            if (trigData) {
                                args.data.body = '<p>Successfully auto accepted/processed the bulkPO items that are polled</p>' + args.data.body
                            }
                            if (trigErr) {
                                args.data.body = '<p>Failed to auto accepted/processed the bulkPO items that are polled</p>' + args.data.body
                            }
                            restClient.post(url, args, function (data) {
                                let resp = JSON.stringify(data);
                                logger.debug("## CRON ## - Email sent" + resp);
                                logger.info('PM polling Notification mail sent');
                            }, function (err) {
                                logger.debug("## CRON ## -  Something went wrong while sending polling status email for " + name + ' : ' + err);
                            });
                        })

                        let isGo95EmptyPMListAvailable = false;
                        Object.keys(emptyPMlists).forEach(i => isGo95EmptyPMListAvailable == false && (i.includes('GO95') || (emptyPMlists[i].data ? emptyPMlists[i].data[0].PO_ITEM_DESCRIPTION == 'GO95' : emptyPMlists[i]['PO_ITEM_DESCRIPTION'] == 'GO95')) ? isGo95EmptyPMListAvailable = true : null)
                        if (Object.keys(go95PMListMapper).length > 0 || isGo95EmptyPMListAvailable) {

                            self.updateFlagsandStatusForGO95List(go95PMListMapper, emptyPMlists, function (err, go95SyncResult) {
                                poNumAvailable ? self.updatePONumForEmptyPmlists(emptyPMlists) : null;
                            })
                        } else {
                            poNumAvailable ? self.updatePONumForEmptyPmlists(emptyPMlists) : null;
                        }

                        callback(null, 'Success')
                    }
                }, { rollbackNeeded: false });
            }
        }
    },
    triggerAutoAcceptFlow: function (cb) {
        let query = queryFactory.fetchQuery('triggerAutoAcceptFlow');
        let params = {}

        params = {
            RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
        };

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                let errorList = (err + '').split('\n');
                let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20003') || errorDetails.includes('ORA-20002')))
                errorData ? (errorData = errorData.split(':')[2]) : errorData = errorList;
                err = new error("400", "Something went wrong while auto accepting/processing the bulkPO items that are polled.", "" + errorData);
                logger.debug("## CRON ## - Error in auto accepting/processing the bulkPO items that are polled: " + err);
                cb(null, err)
            }
            else {
                logger.debug("## CRON ## - SuccessFully auto accepted/processed the bulkPO items that are polled: " + outbinds);
                cb(outbinds, null)
            }
        }, { rollbackNeeded: false });
    },
    updateFlagsandStatusForGO95List: function (go95PMListMapper, emptyPMlists = {}, callback = null) {
        let loopArr = [];
        Object.keys(go95PMListMapper).forEach(po => {
            Object.keys(go95PMListMapper[po]).forEach(tier => {
                if (go95PMListMapper[po][tier]['IS_VALID_UPDATE']) {
                    let row = go95PMListMapper[po][tier]['UPDATE'][0]
                    loopArr.push({
                        PM_LIST_ID: row.PM_LIST_ID,
                        PO_NUM: row.PO_NUM,
                        TYPE: 'UPDATE',
                        PM_COST: go95PMListMapper[po][tier]['NEW_UPDATED_COST'] + '',
                        RECV_COST: null,
                        TIER: tier,
                        LINE: row.LINE
                    })
                }
                if (go95PMListMapper[po][tier]['IS_VALID_RECEIVE']) {
                    let row = go95PMListMapper[po][tier]['RECEIVED'][0]
                    loopArr.push({
                        PM_LIST_ID: row.PM_LIST_ID,
                        PO_NUM: row.PO_NUM,
                        TYPE: 'RECEIVE',
                        PM_COST: null,
                        RECV_COST: go95PMListMapper[po][tier]['NEW_UPDATED_RECV_QTY'] + '',
                        TIER: tier,
                        LINE: row.LINE
                    })
                }
            })
        })
        Object.keys(emptyPMlists).forEach(i => {
            if ((i.includes('GO95') ||
                (emptyPMlists[i].data ? emptyPMlists[i].data[0].PO_ITEM_DESCRIPTION == 'GO95' : emptyPMlists[i]['PO_ITEM_DESCRIPTION'] == 'GO95')) && emptyPMlists[i].PO_ID) {
                loopArr.push({
                    PM_LIST_ID: emptyPMlists[i].data ? emptyPMlists[i].data[0].PM_LIST_ID : emptyPMlists[i].PM_LIST_ID,
                    PO_NUM: emptyPMlists[i].PO_ID,
                    TYPE: 'NEW',
                    PM_COST: null,
                    RECV_COST: null,
                    TIER: null,
                    LINE: null
                })
            }
        })
        let query = queryFactory.fetchQuery('go95PollFlagsUpdation');
        let params = []
        let PM_LIST_ID = [];
        let PO_NUM = [];
        let TYPE = [];
        let PM_COST = [];
        let RECV_COST = [];
        let TIER = [];
        let LINE = [];

        loopArr.forEach(i => {
            PO_NUM.push(i.PO_NUM);
            TYPE.push(i.TYPE);
            PM_COST.push(i.PM_COST);
            PM_LIST_ID.push(i.PM_LIST_ID);
            RECV_COST.push(i.RECV_COST);
            TIER.push(i.TIER);
            LINE.push(i.LINE)
        })

        //PO_NUM = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_NUM  };
        TYPE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: TYPE };
        PM_COST = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_COST };
        PM_LIST_ID = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: PM_LIST_ID };
        RECV_COST = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: RECV_COST };
        TIER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: TIER };
        LINE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE };

        params = {
            PM_LIST_ID, TYPE, PM_COST, RECV_COST, TIER, LINE,
            ITEMCOUNT: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: loopArr.length },
            RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
        };

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                let errorList = (err + '').split('\n');
                let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20003') || errorDetails.includes('ORA-20002')))
                errorData ? (errorData = errorData.split(':')[2]) : errorData = errorList;
                err = new error("400", "Something went wrong while Inserting/updated GO95 poll flags Data.", "" + errorData);
                logger.debug("## CRON ## - Error in Inserting/updated GO95 poll flags Data: " + err);
                callback ? callback(err, null) : null;
            }
            else {
                logger.debug("## CRON ## - SuccessFully Inserted/updated GO95 poll flags Data: " + outbinds);
                oraUtil.execute('commit', {});
                callback ? callback(null, 'Success') : null;
            }
        }, { rollbackNeeded: true });

    },
    updatePONumForEmptyPmlists: function (emptyPMlists) {
        let query = queryFactory.fetchQuery('insertPONumForPMLists');
        let params = []
        let po_num = [];
        let po_bu = [];
        let pmListId = [];
        let po_date = [];
        let po_status = [];
        let pm_list_status = [];

        Object.keys(emptyPMlists).forEach(i => {
            if (emptyPMlists[i].PO_ID) {
                po_num.push(emptyPMlists[i].PO_ID);
                po_bu.push(emptyPMlists[i].data ? emptyPMlists[i].data[0].PO_BU : emptyPMlists[i].PO_BU);
                pmListId.push(emptyPMlists[i].data ? emptyPMlists[i].data[0].PM_LIST_ID : emptyPMlists[i].PM_LIST_ID);
                po_date.push(emptyPMlists[i].PO_DATE);
                po_status.push(emptyPMlists[i].PO_STATUS)
                pm_list_status.push(emptyPMlists[i].PM_LIST_STATUS)
            }
        })

        if (po_num.length > 0) {
            let PO_NUM = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: po_num };
            let PO_BU = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: po_bu };
            let PO_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: po_date };
            let PM_LIST_ID = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: pmListId };
            let PO_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: po_status };
            let PM_LIST_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: pm_list_status };

            params = {
                PM_LIST_ID, PO_NUM, PO_BU, PO_DATE, PO_STATUS, PM_LIST_STATUS,
                ITEMCOUNT: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: po_num.length },
                RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
            };

            oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                if (err) {
                    let errorList = (err + '').split('\n');
                    let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20003') || errorDetails.includes('ORA-20002')))
                    errorData ? (errorData = errorData.split(':')[2]) : errorData = errorList;
                    err = new error("400", "Something went wrong while inserting PO num data.", "" + errorData);
                    logger.debug("## CRON ## - Error in inserting PO Num data: " + err);
                }
                else {
                    logger.debug("## CRON ## - SuccessFully Inserted PO Num Data: " + outbinds);
                }
            }, { rollbackNeeded: false });
        }
    },

    getPollDataFromPS: function (po_bu_list, po_num_list, pmListItems, res, callback = null, pm_ref_list = []) {
        let query = queryFactory.fetchQuery('getPSPollDataFromPSTable');
        let params = []
        for (let i = 0; i < po_bu_list.length; i++)
            query += (i > 0) ? ", :" + i : ":" + i;
        query += " )"

        query += " AND a.po_id IN (";

        for (let i = po_bu_list.length; i < (po_bu_list.length + po_num_list.length); i++)
            query += (i > po_bu_list.length) ? ", :" + i : ":" + i;
        query += " )"
        query += " AND a.PO_STATUS not in ('DN')";
        params = [...po_bu_list, ...po_num_list]

        if (pm_ref_list.length > 0) {
            query += ' UNION ' + queryFactory.fetchQuery('getPSPollDataFromPSTable');
            for (let i = (po_bu_list.length + po_num_list.length); i < (po_bu_list.length + po_num_list.length + po_bu_list.length); i++)
                query += (i > (po_bu_list.length + po_num_list.length)) ? ", :" + i : ":" + i;
            query += " )"

            query += " AND po_ref IN (";
            for (let i = po_bu_list.length + po_num_list.length + po_bu_list.length; i < (po_bu_list.length + po_bu_list.length + po_num_list.length + pm_ref_list.length); i++)
                query += (i > (po_bu_list.length + po_num_list.length + po_bu_list.length)) ? ", :" + i : ":" + i;
            query += " )"

            query += " AND a.PO_STATUS not in ('DN')";
            params = [...po_bu_list, ...po_num_list, ...po_bu_list, ...pm_ref_list]
        }

        if (po_num_list.length == 0 && pm_ref_list.length > 0) {
            query = queryFactory.fetchQuery('getPSPollDataFromPSTable');
            for (let i = 0; i < po_bu_list.length; i++)
                query += (i > 0) ? ", :" + i : ":" + i;
            query += " ) "
            if (pm_ref_list.length > 0) {
                query += " AND a.po_ref IN (";

                for (let i = po_bu_list.length; i < (po_bu_list.length + pm_ref_list.length); i++)
                    query += (i > po_bu_list.length) ? ", :" + i : ":" + i;
                query += " )"
            }
            query += " AND a.PO_STATUS not in ('DN')";
            params = [...po_bu_list, ...pm_ref_list]
        }

        logger.info(query, params)

        oracledb.getConnection(
            {
                user: config.odbPSConfig.user,
                password: config.odbPSConfig.password,
                connectString: config.odbPSConfig.host + ':' + config.odbPSConfig.port + '/' + config.odbPSConfig.serviceName
            },
            function (err, connection) {
                if (err) {
                    logger.info(err)
                    err = new error("500", "Internal Server Error", "Error establising Connection to PeopleSoft" + err);
                    logger.debug("## CRON ## - Error in  establising Connection to PeopleSoft: " + err);
                    if (callback) {
                        callback(null, err);
                    }
                }
                connection.execute(query, params, { autoCommit: true, outFormat: oracledb.OBJECT, maxRows: (po_num_list.length + pm_ref_list.length) * 400 }, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting sites from PS table");
                        logger.debug("## CRON ## - Error getting sites from PS table: " + err);
                        connection.release(
                            function (err1) {
                                if (err1) {
                                    logger.debug("## CRON ## - Error releasing connection PS table: " + err);
                                    if (callback) {
                                        callback(null, err);
                                    }
                                } else {
                                    callback(null, err);
                                }
                            });
                    } else {
                        result = result && result.rows ? result.rows : null;
                        let errorData = null;
                        if (!result) {
                            logger.debug("## CRON ## - NO PO data matched with the PM Lists: ");
                            errorData = new error("400", "NO PO data available", "NO PO data matched with the PM Lists");
                            if (callback) {
                                callback([], null);
                            }
                        } else {
                            let associatedList = [];
                            if (callback) {
                                if (result) {
                                    let newPMListGroup = {}
                                    result.forEach(site => {
                                        if (pm_ref_list.includes(site['PO Reference'])) {
                                            if (newPMListGroup[site['PO Reference']] &&
                                                newPMListGroup[site['PO Reference']][site['PO ID']]) {
                                                newPMListGroup[site['PO Reference']][site['PO ID']].data.push(site)
                                            } else {
                                                if (!newPMListGroup[site['PO Reference']]) {
                                                    newPMListGroup[site['PO Reference']] = {}
                                                }
                                                newPMListGroup[site['PO Reference']][site['PO ID']] = {};
                                                newPMListGroup[site['PO Reference']][site['PO ID']]['data'] = [site];
                                                newPMListGroup[site['PO Reference']][site['PO ID']]['status'] = site['PO Status'];
                                            }
                                        } else {
                                            associatedList.push(site)
                                        }
                                    });

                                    Object.keys(newPMListGroup).forEach(i => {
                                        let poIds = Object.keys(newPMListGroup[i]);
                                        if (poIds.length > 1) {
                                            poIds.forEach(poNumb => {
                                                if (newPMListGroup[i][poNumb]['status'] != 'X') {
                                                    associatedList = [...associatedList, ...newPMListGroup[i][poNumb].data]
                                                }
                                            })
                                        } else {
                                            associatedList = [...associatedList, ...newPMListGroup[i][poIds[0]].data]
                                        }
                                    })
                                };

                                callback([...associatedList], null);
                            }
                        }
                        connection.release(function (err) {
                            if (err) {
                                logger.debug("## CRON ## - Error releasing connection PS table: " + err);
                                logger.info(err.message);
                                if (callback) {
                                    callback([], err);
                                }
                            }
                            logger.info('PS table Connection released Successfully')
                        });
                    }
                });
            }
        );
    },

    generateDiscrepancyReport: function (vpData, peopleSoftData, isDryRunCheck, callback) {
        let cur = new Date();
        let peoplesoftMapper = {};
        peopleSoftData.forEach((i, idx) => {
            let isMaterialSite = false;
            i["PO Qty"] = i['PO Qty'].trim()
            i["PO Qty"] = i["PO Qty"] * 1;
            i["PO Qty"] = i["PO Qty"] + ''

            i["Price"] = i['Price'].trim()
            i["Price"] = i["Price"] * 1;
            i["Price"] = i["Price"] + ''

            if (MATERIAL_ITEM_IDS_LIST.includes(i['PO ItemId']) && ((i["Price"] * 1) > (i["PO Qty"] * 1))) {
                isMaterialSite = true
                let temp = i["Price"];
                i["Price"] = i["PO Qty"];
                i["PO Qty"] = temp;
            }

            if (REPAIR_ITEM_ID_LIST.includes(i['PO ItemId'])) {
                i["Transaction Item Descr"] = i["Transaction Item Descr"].includes('^') ? i["Transaction Item Descr"].split('^')[0] : null
            }

            let merch_amt = i['Merchandise Amt'].trim()
            merch_amt = merch_amt * 1;
            merch_amt = '' + merch_amt;
            i['Merchandise Amt'] = merch_amt;

            if (peoplesoftMapper[i['PO ID']]) {
                if (peoplesoftMapper[i['PO ID']][i.Location]) {
                    if (peoplesoftMapper[i['PO ID']][i.Location][i['PO ItemId']]) {
                        peoplesoftMapper[i['PO ID']][i.Location][i['PO ItemId']].push({ ...i, isSynced: false });
                    } else {
                        peoplesoftMapper[i['PO ID']][i.Location][i['PO ItemId']] = [{ ...i, isSynced: false }];
                    }
                } else {
                    peoplesoftMapper[i['PO ID']][i.Location] = {};
                    //peoplesoftMapper[i['PO ID']][i.Location]['refData']={isVisitedOnce: false, site_name: i['Transaction Item Descr']};
                    peoplesoftMapper[i['PO ID']][i.Location][i['PO ItemId']] = [{ ...i, isSynced: false }];
                }
            } else {
                peoplesoftMapper[i['PO ID']] = {};
                peoplesoftMapper[i['PO ID']][i.Location] = {};
                //peoplesoftMapper[i['PO ID']][i.Location]['refData']={isVisitedOnce: false, site_name: i['Transaction Item Descr']};
                peoplesoftMapper[i['PO ID']][i.Location][i['PO ItemId']] = [{ ...i, isSynced: false }];
            }
        })

        let issuesListMapper = {};

        Object.keys(vpData.pmListItems).forEach((i, idx) => {
            issuesListMapper[i] = [];
            // 1) sites included in IOP PM list but not loaded in peoplesoft
            //2) sites added in peoplesoft but not included in IOP PM list
            //3) sites with the same peoplesoft location ID, but different name in IOP
            if (peoplesoftMapper[i]) {
                Object.keys(vpData.pmListItems[i]['sitesList']).forEach((siteLocationId, siteIdx) => {
                    if (peoplesoftMapper[i][siteLocationId]) {
                        Object.keys(vpData.pmListItems[i]['sitesList'][siteLocationId]).forEach((psItemidVal, psItemIdx) => {
                            if (peoplesoftMapper[i][siteLocationId][psItemidVal]) {
                                //sitename
                                vpData.pmListItems[i]['sitesList'][siteLocationId][psItemidVal].forEach((site, siteIdx) => {

                                    let psSiteData = null;
                                    //logic to get matching site
                                    for (let psSite = 0; psSite < peoplesoftMapper[i][siteLocationId][psItemidVal].length; psSite++) {
                                        let psSiteInfo = peoplesoftMapper[i][siteLocationId][psItemidVal][psSite]
                                        if ((psSiteInfo['Transaction Item Descr'] == site.siteName) && (!psSiteInfo.isSynced)) {
                                            psSiteData = psSiteInfo;
                                            peoplesoftMapper[i][siteLocationId][psItemidVal][psSite]['isSynced'] = true;
                                            break;
                                        }
                                    }

                                    //sitename and cost matching logic
                                    if (psSiteData) {
                                        vpData.pmListItems[i]['sitesList'][siteLocationId][psItemidVal][siteIdx]['isPolled'] = true;
                                        let isCostMatched = [psSiteData["PO Qty"] + '', psSiteData["Price"] + '', psSiteData['Merchandise Amt']].includes(vpData.pmListItems[i]['sitesList'][siteLocationId][[psItemidVal]][siteIdx].cost + '');
                                        if (isCostMatched) {

                                        } else {
                                            issuesListMapper[i].push({
                                                type: 'Cost didn\'t matched for site.',
                                                description: `For site ${site.siteName} with PS_Location_Id as: ${siteLocationId}, ${psItemidVal} as PS_ITEM_ID in IOP PMList, no matching sites with same cost(${vpData.pmListItems[i]['sitesList'][siteLocationId][psItemidVal][siteIdx].cost + ''}) is found in PeopleSoft(PO_Qty: ${psSiteData["PO Qty"] + ''}, Price: ${psSiteData["Price"] + ''}, Mrch_amt: ${psSiteData['Merchandise Amt']}).`,
                                                details: {
                                                    pm_list_id: vpData.pmListItems[i].pmListId,
                                                    po_num: i,
                                                    pm_ref_name: vpData.pmListItems[i].pm_ref_name,
                                                    po_bu: vpData.pmListItems[i].po_bu,
                                                    locationID_in_IOP: siteLocationId
                                                }
                                            })
                                        }
                                    } else {
                                        issuesListMapper[i].push({
                                            type: 'Site is in IOP, but not able to match with PepleSoft sites name data.',
                                            description: `For site ${site.siteName} with PS_Location_Id as: ${siteLocationId}, ${psItemidVal} as PS_ITEM_ID in IOP PMList, no matching sites with same name is found in PeopleSoft.`,
                                            details: {
                                                pm_list_id: vpData.pmListItems[i].pmListId,
                                                po_num: i,
                                                pm_ref_name: vpData.pmListItems[i].pm_ref_name,
                                                po_bu: vpData.pmListItems[i].po_bu,
                                                locationID_in_IOP: siteLocationId
                                            }
                                        })
                                    }
                                })
                                //sites in peoplesoft but not in IOP
                            } else {
                                issuesListMapper[i].push({
                                    type: 'Site PS_ITEM_ID match not found.',
                                    description: `For site with PS_Location_Id as: ${siteLocationId} with ${psItemidVal} as PS_ITEM_ID in IOP PMList, no matching PS_ITEM_ID found in PeopleSoft.`,
                                    details: {
                                        pm_list_id: vpData.pmListItems[i].pmListId,
                                        po_num: i,
                                        pm_ref_name: vpData.pmListItems[i].pm_ref_name,
                                        po_bu: vpData.pmListItems[i].po_bu,
                                        locationID_in_IOP: siteLocationId
                                    }
                                })
                            }
                        })
                    } else {
                        issuesListMapper[i].push({
                            type: 'Site LocationId match not found.',
                            description: `For site with PS_Location_Id as: ${siteLocationId} in IOP PMList, no matching locationId found in PeopleSoft.`,
                            details: {
                                pm_list_id: vpData.pmListItems[i].pmListId,
                                po_num: i,
                                pm_ref_name: vpData.pmListItems[i].pm_ref_name,
                                po_bu: vpData.pmListItems[i].po_bu,
                                locationID_in_IOP: siteLocationId
                            }
                        })
                        Object.keys(peoplesoftMapper[i]).forEach(poMapData => {
                            Object.keys(peoplesoftMapper[i][poMapData]).forEach(psItem => {
                                peoplesoftMapper[i][poMapData][psItem].forEach(site => {
                                    let siteNameData = Object.keys(vpData.pmListItems[i]['sitesList'][siteLocationId]);
                                    siteNameData = vpData.pmListItems[i]['sitesList'][siteLocationId][siteNameData[0]][0]['siteName'];

                                    if (site['Transaction Item Descr'] == siteNameData) {
                                        issuesListMapper[i].push({
                                            type: 'Site with same name is in PeopleSoft, but not able to match PS_LOCATION_ID with IOP sites data',
                                            description: `For site ${site['Transaction Item Descr']} with PS_Location_Id as: ${site.Location} with ${site['PO ItemId']} as PS_ITEM_ID in Peoplesoft, no matching site found in IOP PMList data.`,
                                            details: {
                                                pm_list_id: vpData.pmListItems[i].pmListId,
                                                po_num: i,
                                                pm_ref_name: vpData.pmListItems[i].pm_ref_name,
                                                po_bu: vpData.pmListItems[i].po_bu,
                                                locationID_in_IOP: siteLocationId
                                            }
                                        })
                                    }
                                })
                            })
                        })

                    }

                    if (peoplesoftMapper[i][siteLocationId]) {
                        Object.keys(peoplesoftMapper[i][siteLocationId]).forEach(psItem => {
                            peoplesoftMapper[i][siteLocationId][psItem].forEach(site => {
                                if (!site.isSynced) {
                                    issuesListMapper[i].push({
                                        type: 'Site is in PeopleSoft, but not able to match with IOP sites data',
                                        description: `For site ${site['Transaction Item Descr']} with PS_Location_Id as: ${site.Location} with ${site['PO ItemId']} as PS_ITEM_ID in Peoplesoft, no matching site found in IOP PMList data.`,
                                        details: {
                                            pm_list_id: vpData.pmListItems[i].pmListId,
                                            po_num: i,
                                            pm_ref_name: vpData.pmListItems[i].pm_ref_name,
                                            po_bu: vpData.pmListItems[i].po_bu,
                                            locationID_in_IOP: siteLocationId
                                        }
                                    })
                                }
                            })
                        })
                    }
                })
            } else {
                issuesListMapper[i].push({
                    type: 'PO# match not found',
                    description: 'No PO# found for PMlists in peopleSoft for PO# data in VPDB',
                    details: {
                        pm_list_id: vpData.pmListItems[i].pmListId,
                        po_num: i,
                        pm_ref_name: vpData.pmListItems[i].pm_ref_name,
                        po_bu: vpData.pmListItems[i].po_bu,
                        location: null
                    }
                })
            }
        })
        callback(null, { issuesListMapper, peoplesoftMapper })
    },

    /**
     * Weekly sync up job
    */

    startWeeklyPollSchedulerInternally: function () {
        logger.debug("## CRON ## - Starting PMService PS Weekly Poll Scheduler");
        try {
            psWeeklyPollTaskScheduler.start();
            logger.info("Starting PS Weekly Poll Scheduler")
        } catch (error) {
            logger.debug("## CRON ## - Something went wrong while starting PS Weekly Poll Task Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
        }
    },
    stopWeeklyPollSchedulerInternally: function (callback) {
        logger.debug("## CRON ## - Stopping PMService PS Weekly Poll Scheduler");
        try {
            psWeeklyPollTaskScheduler.stop();
            psWeeklyPollTaskScheduler.destroy();
            logger.info("Successfully stopped and destroyed PS Weekly Poll scheduler")
            callback ? callback('Successfully stopped PS Weekly Poll scheduler', null) : null;
        } catch (error) {
            logger.debug("## CRON ## - Something went wrong while stopping PS Weekly Poll Task Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
            callback ? callback(null, err) : null;
        }
    },
    startWeeklyPollScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Starting PMService PS Weekly Poll Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('PSWeeklyPoll')
        if (status && status == 'scheduled') {
            logger.debug("## CRON ## -  PS Weekly Poll Task Scheduler is active ");
            let err = new error('500', 'Internal Server Error', "PS Weekly Poll Task Scheduler is active");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Starting PS Weekly Poll Task Scheduler ");
                psWeeklyPollTaskScheduler.start();
                logger.info("Starting PS Weekly Poll Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while starting PS Weekly Poll Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    stopWeeklyPollScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Stopping PMService PS Weekly Poll Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('PSWeeklyPoll');
        if (status && status == 'stoped') {
            logger.debug("## CRON ## -  PS Weekly Poll Task Scheduler is already in stopped state. ");
            let err = new error('500', 'Internal Server Error', "PS Weekly Poll Task Scheduler is already in stopped state");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Stopping PS Weekly Poll Task Scheduler ");
                psWeeklyPollTaskScheduler.stop();
                logger.info("Stopped PS Weekly Poll Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while stopping PS Weekly Poll Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },

    /**
     * Vendor Email Scheduler
     */
    startVendorEmailSchedulerInternally: function () {
        logger.debug("## CRON ## - Starting PMService Vendor Email Scheduler");
        try {
            vendorNotifyTaskScheduler.start();
            logger.info("Starting Vendor Email Scheduler")
        } catch (error) {
            let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
            logger.debug("## CRON ## - Something went wrong while starting Vendor Email Task Scheduler. ", err + '');
        }
    },
    stopVendorEmailSchedulerInternally: function (callback) {
        logger.debug("## CRON ## - Stopping PMService Vendor Email Scheduler");
        try {
            vendorNotifyTaskScheduler.stop();
            vendorNotifyTaskScheduler.destroy();
            callback ? callback('Successfully stopped Vendor email scheduler') : null;
            logger.info("Successfully stopped and destroyed Vendor email scheduler");
        } catch (err1) {
            logger.debug("## CRON ## - Something went wrong while stopping Vendor Email Task Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
            logger.info(err)
            callback ? callback(null, err) : null;
        }
    },
    startVendorEmailScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Starting PMService vendor email Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('VendorEmail')
        if (status && status == 'scheduled') {
            logger.debug("## CRON ## -  Vendor Email Task Scheduler is active ");
            let err = new error('500', 'Internal Server Error', "Vendor Email Task Scheduler is active");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Starting Vendor Email Scheduler ");
                vendorNotifyTaskScheduler.start();
                logger.info("Starting Vendor Email scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while starting Vendor Email Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    stopVendorEmailScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Stopping Vendor Email Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('VendorEmail');
        if (status && status == 'stoped') {
            logger.debug("## CRON ## -  Vendor Email Scheduler is already in stopped state. ");
            let err = new error('500', 'Internal Server Error', "Vendor Email Scheduler is already in stopped state");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Stopping Vendor Email Task Scheduler ");
                vendorNotifyTaskScheduler.stop();
                logger.info("Stopped Vendor Email Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while stopping Vendor Email Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    sendDeviationsEmailToVendors: function (req, res, next) {
        let query = queryFactory.fetchQuery('getVendorEmailDevList');
        var output = {};
        var params = {};
        let self = this;
        let isDryRunCheck = false;
        let responseArr = [];
        let email = null;


        if (req) {
            isDryRunCheck = req.query.isDryRunCheck || null

            if (_.isEmpty(isDryRunCheck) || isDryRunCheck == 'undefined' || isDryRunCheck == 'null') {
                var err = new error("400", "Bad Request", "Required param isDryRunCheck cannot be null/undefined");
                output.errors = err;
                return res.status(400).json(output);
            }

            isDryRunCheck ? isDryRunCheck = isDryRunCheck.toLowerCase() : null
            isDryRunCheck == 'true' ? isDryRunCheck = true : (isDryRunCheck == 'false' ? isDryRunCheck = false : isDryRunCheck = true)


            if (isDryRunCheck) {
                email = req.query.sendEmailTo || null;
                if (_.isEmpty(email) || email == 'undefined' || email == 'null') {
                    logger.debug("## CRON ## - email should be a valid value in API call")
                    var err = new error("400", "Bad Request", "Required param Email cannot be null/undefined");
                    responseArr.push(err);
                    output.errors = responseArr;
                    return res.status(400).json(output);
                }
            } else {
                email = null;
            }
        }

        oraUtil.execute(query, {}, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving vendor email data");
                logger.debug("## CRON ## - Error retriving returned deviation list" + err);
                res ? res.status(500).json(err) : null
            }
            else {
                var newLists = {}
                self.sendEmailDeviationsgo95(result, email, function (resp, uniquePMLists) {

                    newLists[resp.PM_LIST_ID] = resp.execStatus ? "SUCCESS" : "FAILURE"

                    if (Object.keys(newLists).length === uniquePMLists.length) {

                        res ? res.status(200).json(newLists) : null;
                    }

                })



            }
        });


    },
    sendEmailDeviationsgo95: function (result, emailId, callbackEmail) {
        let authHeader = config.app.authHeader;
        let output = {};
        let resArray = new Array();
        var email = emailId;
        let attachmentsData = []
        var url = config.oneNotificationEmail.url;
        if (result.length > 0) {


            var flags = [], uniquePMLists = [], l = result.length, i, resFlag = [];
            for (i = 0; i < l; i++) {
                if (flags[result[i].PM_LIST_ID]) continue;
                flags[result[i].PM_LIST_ID] = true;
                uniquePMLists.push({ PM_LIST_ID: result[i].PM_LIST_ID, execStatus: false });

            }

            uniquePMLists.forEach(val => {
                const currentResult = result.filter(i => i.PM_LIST_ID == val.PM_LIST_ID)

                if (currentResult.length > 0) {
                    let refData = ''

                    refData += '<br><p><ol>'

                    currentResult.forEach((val, index) => {
                        let item = val
                        let i = index + 1
                        let deviationNameText = !!item.DEVIATION_NAME ? '<span style="color: orange">"' + item.DEVIATION_NAME + '"</span>' + ' identified ' : ''
                        let poleNumberText = ''
                        let siteNameText = !!item.PM_LOCATION_NAME ? 'at site ' + item.PM_LOCATION_NAME.split('^')[1] + ' ' : ''
                        let inspDate = !!item.INSP_COMPLETION_DATE ? 'on ' + moment(item.INSP_COMPLETION_DATE).format('MM/DD/YYYY') + ' has been returned by Verizon ' : ''
                        let mgrComments = !!item.REMEDIATION_COMMENTS ? 'with ' + item.REMEDIATION_COMMENTS : ''
                        let completeMsg = deviationNameText + poleNumberText + siteNameText + inspDate + mgrComments
                        if (item.DEVIATION_NAME) {
                            refData += '<li style="color: black">' + completeMsg + '</li>'
                        } else {
                            refData += '<li style="color: black">' + ' - no deviation with deviation name found' + '</li>'
                        }
                    })
                    refData += '</ol>'

                    let body = {
                        "body": refData + `<p>Please log into Verizon Vendor Portal to update the deviation owner accordingly</p>`,
                        "from": "Vendor Portal",
                        "sourceName": "Vendor portal",
                        "transactionId": "Transaction_VP_PMService",
                        "attachments": attachmentsData,
                        "recipients": [
                            !!email ? email : item.VENDOR_EMAIL
                        ],
                        "subject": "Verizon GO95 pole inspection deviation returned, please check"
                    }

                    if (process.env.NODE_ENV !== "production") {
                        body.subject = 'NON PROD- ' + body.subject
                    }

                    let args = {
                        headers: {
                            "Accept": "application/json",
                            "Content-Type": "application/json",
                            "Authorization": config.oneNotificationEmail.token
                        },
                        data: body
                    };
                    if (currentResult.length > 0) {
                        args.data.body = '<p>' + args.data.body + '</p>'
                    }
                    var currObj = {}
                    restClient.post(url, args, function (data) {
                        let resp = JSON.stringify(data);


                        logger.debug("## CRON ## - Email sent" + resp);
                        logger.info('Returned deviations Notification mail sent');

                        currObj = { PM_LIST_ID: val.PM_LIST_ID, execStatus: true }

                        callbackEmail(currObj, uniquePMLists)

                    }, function (err) {


                        logger.info("## CRON ## -  Something went wrong while sending Returned deviations email : " + err);
                        currObj = { PM_LIST_ID: val.PM_LIST_ID, execStatus: false }
                        callbackEmail(currObj, uniquePMLists)
                    });

                }
            })


        }
        else {
            logger.debug("## CRON ## - No deviations returned by verizon")
            logger.info("## CRON ## - No deviations returned by verizon")
        }


    },
    sendEmailToVendors: function (req, res, next) {
        let query = queryFactory.fetchQuery('getVendorEmailList');
        var output = {};
        var params = {};
        let self = this;
        let isDryRunCheck = false;
        let pmListIdFilter = null
        let email = null;
        let pollCount = 3000;

        if (req) {
            isDryRunCheck = req.query.isDryRunCheck || 'true'

            if (_.isEmpty(isDryRunCheck) || isDryRunCheck == 'undefined' || isDryRunCheck == 'null') {
                var err = new error("400", "Bad Request", "Required param isDryRunCheck cannot be null/undefined");
                output.errors = err;
                return res.status(400).json(output);
            }

            isDryRunCheck ? isDryRunCheck = isDryRunCheck.toLowerCase() : null
            isDryRunCheck == 'true' ? isDryRunCheck = true : (isDryRunCheck == 'false' ? isDryRunCheck = false : isDryRunCheck = true)

            pmListIdFilter = req.query.pmListId || null;
            if (isDryRunCheck) {
                email = req.query.sendEmailTo || null;
                if ((_.isEmpty(email) || email == 'undefined' || email == 'null') && !isDryRunCheck) {
                    logger.debug("## CRON ## - email should be a valid value in API call")
                    var err = new error("400", "Bad Request", "Required param Email cannot be null/undefined");
                    responseArr.push(err);
                    output.errors = responseArr;
                    return res.status(400).json(output);
                }
            } else {
                email = null;
            }
        }

        if (pmListIdFilter) {
            countQuery += ` where pm_list_id = ${pmListIdFilter}`;
            query += ` where pm_list_id = ${pmListIdFilter}`;
        }

        let url = config.opsTrackerService.url;
        let args = {
            parameters: {
                api_recordtype: "c2vzwvendor",
                api_size: 0,
                api_fields: 'vendor_id,vendor_name,area,region,service_email,vendor_category,vendor_category,peoplesoft_id,vendor_portal,phone,mdg_id',
                'api_where_1[key]': 'area',
                'api_where_1[operator]': 'like',
                'api_where_1[value]': '*'/*,
                'api_where_2[condition]': 'and',
                'api_where_2[key]': 'vendor_portal',
                'api_where_2[operator]': 'equals',
                'api_where_2[value]': '1'*/
            },
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json"
            }
        };
        if(config.vendorManagementAPITOIOP === 'Y'){
			url= config.iopServiceUrl + `/vendor-management/vendors`
			args.parameters = {}
		}
        let vendorsData = []
        let resArray = []

        restClient.get(url, args, function (data, response) {
            logger.debug("## IOP ## => Recieved vendors Data")
			if ((config.vendorManagementAPITOIOP === 'Y' && data?.data?.length > 0) || (data && data.data && data.data.listitems && data.data.listitems.length > 0)) {
                if (config.vendorManagementAPITOIOP === 'Y') {
					vendorsData = data.data.map(v => ({
						"vendor_id": v.vendorId || "",
						"service_email": v.serviceEmail || "",
						"vendor_sponsor_id": v.vendorSponsorId || "",
						"vendor_name": v.vendorName || "",
						"vendor_category": v.vendorCategory || "",
						"peoplesoft_id": "",
						"vendor_portal": v.vendorPortal || "",
						"phone": v.phone || "",
						"meta_universalid": v.metaUniversalId || "",
						"mdg_id": v.mdgId || "",
						"area" : v.area || "",
						"region" : v.region || "",
						"address": v.address || "",
						"city":v.city || "",
						"state" : v.state || "",
						"zip" : v.zip,
						"is_disabled" : v.isDisabled,
						"meta_createdby" : v.createdBy || "",
						"meta_lastupdateby" : v.modifiedBy || "",
						"can_see_group" : v.canSeeGroup || "",
						"pricing_macro_ant_tow" : v.pricingMacroAntTow || "",
						"pricing_small_cell" : v.pricingSmallCell || ""
					}))
				}
				else{
                    vendorsData = JSON.parse(JSON.stringify(data.data.listitems));
				}
                oraUtil.execute(query, {}, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving vendor email data");
                        logger.debug("## CRON ## - Error retriving vendor email data " + err);
                        res ? res.status(500).json(err) : null
                    }
                    else {
                        let vendorMap = {};
                        vendorsData.forEach(i => vendorMap[i.vendor_id + ''] = { ...i, service_email: i.service_email ? i.service_email.split(';').map(i => i.trim()) : [] })
                        let vendorGroup = {};
                        result.forEach(item => {
                            if (vendorGroup[item['VENDOR_ID']]) {
                                vendorGroup[item['VENDOR_ID']]['data'].push(item)
                            } else {
                                vendorGroup[item['VENDOR_ID']] = {
                                    "vendorDetails": vendorMap[item['VENDOR_ID'] + ''],
                                    "data": [item]
                                };
                            }
                        })
                        let pm_list_item_ids = result.map(i => i.PM_LIST_ITEM_ID)
                        self.sendVendorEmail(vendorGroup, email, function (data1, err1) {
                            res ? res.status(200).json({ vendors: { ...data1.outputList }, errors: err1 }) : null
                            if (data1) {
                                isDryRunCheck ? null : self.updateVendorEmailNotifiers(pm_list_item_ids)
                            }
                        })
                    }
                });
            } else {
                logger.debug("## IOP ## => No data found for vendors ");
                let err = new error('500', 'Internal Server Error', "Server has not returned vendor field values");
                resArray.push(err);
                output.errors = resArray;
                res ? res.send(500).json(output) : logger.info('Failed to get vendors', err)
            }
        }, function (err) {
            logger.debug("## IOP ## => Internal server error occured while fetching the vendors ");
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the vendors");
            resArray.push(err1);
            output.errors = resArray;
            res ? res.send(500).json(output) : logger.info('Failed to get vendors', err)
        });
    },
    sendVendorEmail: function (data, dryRunEmail = null, callback) {
        let outputList = {
        }
        let email = null;
        Object.keys(data).forEach((id, index) => {
            email = null
            let vendorAndReceivedSitesData = data[id];
            if (!dryRunEmail) {
                email = vendorAndReceivedSitesData.vendorDetails.service_email
            } else {
                email = [dryRunEmail]
            }

            let attachmentArray = data[id].data
            let namesList = {};
            let poNumList = {};
            attachmentArray = attachmentArray.map(item => {
                namesList[item.PM_LIST_NAME] = item.PM_LIST_NAME;
                poNumList[item.PO_NUM] = item.PO_NUM;
                let site = {
                    "PM LIST NAME": item.PM_LIST_NAME,
                    "PO #": item.PO_NUM,
                    "VENDOR NAME": item.VENDOR_NAME,
                    "VENDOR ID": item.VENDOR_ID,
                    "PS LOCATION ID": item.PS_LOCATION_ID,
                    "SITE ID": item.SITE_ID,
                    "SITE NAME": item.PM_LOCATION_NAME,
                    "LINE": item.LINE,
                    "COST": item.PM_COST,
                    "SITE STATUS": item.ITEM_STATUS,
                    "START DATE": moment(item.START_DATE).format('DD/MM/YYYY'),
                    "DUE DATE": moment(item.DUE_DATE).format('DD/MM/YYYY'),
                    "COMPLETED DATE": item.COMPLETED_DATE ? moment(item.COMPLETED_DATE).format('DD/MM/YYYY') : null,
                    "COMPLETED BY": item.COMPLETED_BY
                };
                return site;
            })
            namesList = Object.keys(namesList).join(',')
            poNumList = Object.keys(poNumList).join(',')

            let xlsxFile = json2xls(attachmentArray);
            let buff = Buffer.from(xlsxFile, 'binary');
            let sitesBase64data = buff.toString('base64');
            let attachmentsData = []
            attachmentsData.push({
                "fileName": 'Sites List',
                "fileIn64Form": sitesBase64data,
                "fileExtension": "xlsx"
            });
            logger.info("## CRON ## - Sending email to ", email.join(', '))
            let authHeader = config.app.authHeader;
            let output = {};
            let resArray = new Array();

            var url = config.oneNotificationEmail.url;

            let body = {
                "body": `<p>Please refer the below attachment for the sites that are recieved by PO Team</p>`,
                "from": "Vendor Portal",
                "sourceName": "Vendor portal",
                "transactionId": "Transaction_VP_PMService",
                "attachments": attachmentsData,
                "recipients": email,
                "cc": ["VENDORPORTALDEVEMAILS@one.verizon.com"],
                "subject": "VP-PM RECEIVED SITES NOTIFICATION"
            }

            body.body = `<p>The following sites that are assigned to vendor ${vendorAndReceivedSitesData.vendorDetails.vendor_name} got received by the Verizon PO team</p>
            <p>Please refer the below attachment for the sites that are recieved by PO Team</p>
            <p>The lines on the POs in the attachment have been received by Verizon, Please follow your BAU process to submit the invoice.</p> 
            <table style="border:none;font-weight:bold">
                <tr>
                    <td style="border:none;font-size:medium">***PO #:</td><td style="border:none;color:red;font-size:medium;">${poNumList}</td>
                </tr>
                <tr >
                    <td style="border:none;font-size:medium">***Vendor:</td><td style="border:none;color:red;font-size:medium;">${vendorAndReceivedSitesData.vendorDetails.vendor_name}</td>
                </tr>
                <tr>
                    <td style="border:none;font-size:medium">***PO Reference:</td><td style="border:none;color:red;font-size:medium;">${namesList}</td>
                </tr>
            </table>`

            if (process.env.NODE_ENV !== "production") {
                body.subject = 'NON PROD- ' + body.subject
                body.recipients = [config.devDistro.emails] 
                body.cc = [config.devDistro.emails] 
            }
            var args = {
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                    "Authorization": config.oneNotificationEmail.token
                },
                data: body
            };

            restClient.post(url, args, function (resdata) {
                let resp = JSON.stringify(resdata);
                logger.debug("## CRON ## - Email sent" + resp);
                logger.info('PM Notification  mail sent');
                logger.info("## CRON ## -  Sent Recv status email for vendor :" + body.recipients.join());
                outputList[vendorAndReceivedSitesData.vendorDetails.vendor_name] = 'success'
                if (Object.keys(data).length - 1 == index) {
                    callback({ outputList }, null)
                }
            }, function (err) {
                outputList[vendorAndReceivedSitesData.vendorDetails.vendor_name] = 'failed'
                logger.info("## CRON ## -  Something went wrong while sending status email for vendor :" + id + ' : ' + err);
                callback(null, err)
            });
        })
    },
    updateVendorEmailNotifiers: function (ids = []) {
        let params = ids;
        let query = queryFactory.fetchQuery('updateVendorsNotifyFlag')
        for (let i = 0; i < params.length; i++)
            query += (i > 0) ? ", :" + i : ":" + i;
        query += ")"
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error updating activity tracker column data");
                logger.debug("Error updating activity tracker column  data: " + err);
            }
            else {
                logger.debug("No of sites updated:" + rowsAffected);
            }
        });
    },

    /**
     * Site Sync Functions
     */
    /*startSitesSyncSchedulerInternally: function () {
        logger.debug("## CRON ## - Starting PMService SitesSync Scheduler");
        try {
            sitesSyncTaskScheduler.start();
            logger.info("Starting SitesSync Scheduler")
        } catch (error) {
            logger.debug("## CRON ## - Something went wrong while starting SitesSync Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
        }
    },
    stopSitesSyncSchedulerInternally: function (callback) {
        logger.debug("## CRON ## - Stopping PMService SitesSync Scheduler");
        try {
            sitesSyncTaskScheduler.stop();
            sitesSyncTaskScheduler.destroy();
            logger.info("Successfully stopped and destroyed SitesSync scheduler")
            callback ? callback('Successfully stopped SitesSync scheduler', null) : null;
        } catch (error) {
            logger.debug("## CRON ## - Something went wrong while stopping SitesSync Task Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
            callback ? callback(null, err) : null;
        }
    },
    starSitesSyncScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Starting PMService SitesSync Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('SitesSync')
        if (status && status == 'scheduled') {
            logger.debug("## CRON ## -  SitesSync Task Scheduler is active ");
            let err = new error('500', 'Internal Server Error', "SitesSync Task Scheduler is active");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Starting SitesSync Task Scheduler ");
                sitesSyncTaskScheduler.start();
                logger.info("Starting SitesSync Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while starting SitesSync Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    stopSitesSyncScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Stopping PMService SitesSync Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('SitesSync');
        if (status && status == 'stoped') {
            logger.debug("## CRON ## -  SitesSync Task Scheduler is already in stopped state. ");
            let err = new error('500', 'Internal Server Error', "SitesSync Task Scheduler is already in stopped state");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Stopping SitesSync Task Scheduler ");
                psPollTaskScheduler.stop();
                logger.info("Stopped SitesSync Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while stopping SitesSync Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },*/
    syncSitesData: function (req, res, callback) {
        logger.debug(" Sync Site/Switch list for Market, SubMarket, managerId, PMType :");
        let output = {};
        let resArray = new Array();

        let market = req.query.market ? req.query.market : null;
        let submarket = req.query.submarket ? req.query.submarket : null;
        let mgrid = req.query.mgrId ? req.query.mgrId : null;
        let etype = req.query.pmType ? req.query.pmType : null;
        let location = req.query.location ? req.query.location : null;
        let isDryRunCheck = req.query.isDryRunCheck ? req.query.isDryRunCheck : null;

        /* if (_.isEmpty(isDryRunCheck) || isDryRunCheck == 'undefined' || isDryRunCheck == 'null') {
            logger.debug("## CRON ## - isDryRunCheck should be true/false in API call");
            var err = new error("400", "Bad Request", "Required param isDryRunCheck cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            res ? res.status(400).json(output) : null;
        }
        isDryRunCheck ? isDryRunCheck = isDryRunCheck.toLowerCase() : null

        isDryRunCheck == 'true' ? isDryRunCheck = true : (isDryRunCheck == 'false' ? isDryRunCheck = false : isDryRunCheck = true);
         */
        (location && location == 'SITE') ? location = 'custom_siteEquipment' : ((location && location == 'SWITCH') ? location = 'custom_switchEquipment' : location = null);


        if (_.isEmpty(market) || market == 'undefined' || market == 'null') {
            var err = new error("400", "Bad Request", "Required field market cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            market = market.toUpperCase();
        }

        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == 'null') {
            var err = new error("400", "Bad Request", "Required field subMarket cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            submarket = submarket.toUpperCase();
        }

        if (_.isEmpty(etype) || etype == 'undefined' || etype == 'null') {
            var err = new error("400", "Bad Request", "Required field PMType cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            etype = etype.toUpperCase();
        }

        if (_.isEmpty(mgrid) || mgrid == 'undefined' || mgrid == 'null') {
            if (['POLE', 'TOWER'].includes(etype)) {
                mgrid = ''
            } else {
                var err = new error("400", "Bad Request", "Required field Manager cannot be null/undefined");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
        } else {
            mgrid = mgrid.toUpperCase();
            if (['POLE', 'TOWER'].includes(etype)) {
                mgrid = ''
            }
        }

        if (_.isEmpty(location) || location == 'undefined' || location == 'null') {
            var err = new error("400", "Bad Request", "Required field Location cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            location = location.toUpperCase();
        }

        let url = config.opsTrackerService.url;
        let args = {
            parameters: {
                api_recordtype: location,
                etype
            },
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json"
            }
        };

        let sitesList = [];
        let equipmentSitesList = []
        args.parameters = { ...args.parameters, market, submarket, mgrid };

        etype == 'TOWER' ? delete args.parameters.mgrid : null;
        if(config.replaceOPSAPITOIOP === 'Y'){
            // let etype =  PM_TYPE || 'GENERATOR'
            url= config.iopServiceUrl + `/sitenest/iop/api/opsinv/equipmentInfo/${etype}`
            args.parameters = {
                area: market,
                region: submarket,
                mgr_id: mgrid
            }
             if(['TOWER','POLE'].includes(etype))
                 delete args.parameters.mgr_id 
        }
        async.series([
            (callback) => {
                restClient.get(url, args, function (data, response) {
                    if (data && data.data && data.data.listitems && data.data.listitems.length > 0) {
                        let list = JSON.parse(JSON.stringify(data.data));
                        if (list.listitems.length) {
                            let towerTypesList = ["guyed structure", "monopole", "pole", "self support", "self support (lattice)", "stealth structure (guyed)",
                                "stealth structure (self support)", "tower", "utility pole/tower"];
                            list['filteredList'] = list.listitems.filter(item => {
                                let pushItem = item;

                                let isValidFilter = true;
                                if (etype == 'POLE' && item.equipmentinfo.length == 0) {
                                    isValidFilter = false;
                                }
                                if (etype == 'TOWER' && (item.equipmentinfo.length == 0 || !towerTypesList.includes(item.equipmentinfo[0].towertype.toLowerCase()) || item.equipmentinfo.filter(i => i.tower_managed_by.toUpperCase().includes('VERIZON')).length == 0)) {
                                    isValidFilter = false;
                                }
                                if (item.equipmentinfo && item.equipmentinfo.length > 0 && (item.site_status).toLowerCase() !== 'decommissioned' && isValidFilter) {
                                    if (etype == "TOWER") {
                                        if (isValidFilter && item.equipmentinfo.filter(i => i.tower_managed_by.toUpperCase().includes('VERIZON').length)) {
                                            item.equipmentinfo = item.equipmentinfo.map(eq => { return { ...eq, meta_universalid: item.meta_universalid } })
                                            equipmentSitesList.push(item);
                                        }
                                    } else {
                                        (etype == 'POLE') ? item.equipmentinfo = item.equipmentinfo.map(eq => {
                                            eq.go95_audit_required ? null : isValidFilter = false;
                                            return { ...eq, 'towertype': item.towertype || null }
                                        }) : null;
                                        equipmentSitesList.push(item)
                                    }
                                }
                                item.ps_loc = item.ps_loc * 1 ? item.ps_loc * 1 + '' : item.ps_loc
                                return (((item.site_status).toLowerCase() !== 'decommissioned') && isValidFilter)
                            })
                        }
                        delete list.listitems;
                        list.listcount = list['filteredList'].length
                        sitesList = list['filteredList']
                        callback();
                    } else {
                        logger.debug(" No data found for Site/Switch List ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned Site/Switch values");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                }, function (err) {
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the Site/Switch List");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1);
                });
            },
            (callback) => {
                logger.info("Loading sites data to pmData", sitesList.length);
                let [SITE_UNID, SITE_ID, SITE_NAME, PS_LOCATION_ID, LOCUS_ID, MDG_ID, SITE_PRIORITY, SITE_STATUS, SITE_TYPE, SITE_ONAIR_DATE,
                    SITE_LATITUDE, SITE_LONGITITUDE, SITE_ADDRESS, SITE_CITY, SITE_STATE, SITE_COUNTY, SITE_ZIPCODE, SWITCH,
                    SITE_MANAGER_ID, SITE_MANAGER_NAME, SWITCH_MANAGER_ID, SWITCH_MANAGER_NAME, SITE_TECHID, SITE_TECH_NAME,
                    LAST_ACTIVITY_TRACKER, MARKET, SUB_MARKET, COMPANY_CODE, TOWER_MANAGED_BY, TOWER_DAS_VZW_OWNED, GROUNDKEEPING_BY_VZW, HAS_FIRE_EXTINGUISHER,
                    NUM_OF_EXTINGUISHER, LAST_UPDATED_BY] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []];

                let [SITE_UUID_EQ_DTL, SITE_UNID_EQ_DTL, EQUIPMENT_UUID, EQUIPMENT_UNID, EQUIPMENT_TYPE,
                    IS_EQUIPMENT_AVAILABLE, LAST_UPDATED_BY_EQ_DTL] = [[], [], [], [], [], [], []];

                let [SITE_UUID_EQ_INFO, SITE_UNID_EQ_INFO, EQUIPMENT_UUID_EQ_INFO, EQUIPMENT_UNID_EQ_INFO, EQUIPMENT_ATTRIBUTE_NAME,
                    EQUIPMENT_ATTRIBUTE_VALUE, LAST_UPDATED_BY_EQ_INFO] = [[], [], [], [], [], [], []];

                let equipmetUniqId = etype == 'HVAC' ? 'hvac_unit_id' : (etype == 'GENERATOR' ? 'meta_universalid' : (etype == 'POLE' ? 'pole_unid' : 'meta_universalid'))
                //hvac_unit_id instead of serial_number
                sitesList.forEach((item, index) => {
                    item.soa = item.soa && item.soa!=='Invalid date' ? item.soa.split(' ')[0].split('-').reverse().join('/') : null;
                    item.site_priority = item.site_priority ? item.site_priority + '' : null
                    SITE_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.meta_universalid] : SITE_UNID.val.concat(item.meta_universalid) };
                    SITE_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.site_id] : SITE_ID.val.concat(item.site_id) };
                    SITE_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.site_name] : SITE_NAME.val.concat(item.site_name) };
                    PS_LOCATION_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.ps_loc] : PS_LOCATION_ID.val.concat(item.ps_loc) };
                    LOCUS_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.locus_id] : LOCUS_ID.val.concat(item.locus_id) };
                    MDG_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.mdg_id] : MDG_ID.val.concat(item.mdg_id) };
                    SITE_PRIORITY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.site_priority] : SITE_PRIORITY.val.concat(item.site_priority) };
                    SITE_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.site_status] : SITE_STATUS.val.concat(item.site_status) };
                    SITE_TYPE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.site_type] : SITE_TYPE.val.concat(item.site_type) };
                    SITE_ONAIR_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.soa] : SITE_ONAIR_DATE.val.concat(item.soa) };
                    SITE_LATITUDE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.latitude_decimal] : SITE_LATITUDE.val.concat(item.latitude_decimal) };
                    SITE_LONGITITUDE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.longitude_decimal] : SITE_LONGITITUDE.val.concat(item.longitude_decimal) };
                    SITE_ADDRESS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.address] : SITE_ADDRESS.val.concat(item.address) };
                    SITE_CITY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.city] : SITE_CITY.val.concat(item.city) };
                    SITE_STATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.st] : SITE_STATE.val.concat(item.st) };
                    SITE_COUNTY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.county] : SITE_COUNTY.val.concat(item.county) };
                    SITE_ZIPCODE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.zip] : SITE_ZIPCODE.val.concat(item.zip) };
                    SWITCH = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.switch] : SWITCH.val.concat(item.switch) };
                    SITE_MANAGER_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.manager_id.toLowerCase()] : SITE_MANAGER_ID.val.concat(item.manager_id.toLowerCase()) };
                    SITE_MANAGER_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.manager_name] : SITE_MANAGER_NAME.val.concat(item.manager_name) };
                    SWITCH_MANAGER_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.switch_manager_id_1] : SWITCH_MANAGER_ID.val.concat(item.switch_manager_id_1) };
                    SWITCH_MANAGER_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.switch_manager_name_1] : SWITCH_MANAGER_NAME.val.concat(item.switch_manager_name_1) };
                    SITE_TECHID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.tech_id.toLowerCase()] : SITE_TECHID.val.concat(item.tech_id.toLowerCase()) };
                    SITE_TECH_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.tech_name] : SITE_TECH_NAME.val.concat(item.tech_name) };
                    LAST_ACTIVITY_TRACKER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [null] : LAST_ACTIVITY_TRACKER.val.concat(null) };
                    LAST_UPDATED_BY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? ['SYSTEM INSERT'] : LAST_UPDATED_BY.val.concat('SYSTEM INSERT') };
                    MARKET = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [market] : MARKET.val.concat(market) };
                    SUB_MARKET = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [submarket] : SUB_MARKET.val.concat(submarket) };
                    COMPANY_CODE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.company_code] : COMPANY_CODE.val.concat(item.company_code) };
                    TOWER_MANAGED_BY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.tower_managed_by] : TOWER_MANAGED_BY.val.concat(item.tower_managed_by || null) };
                    TOWER_DAS_VZW_OWNED = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.tower_das_vzw_owned + ''] : TOWER_DAS_VZW_OWNED.val.concat(item.tower_das_vzw_owned + '' || null) };
                    GROUNDKEEPING_BY_VZW = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.groundskeeping_by_vzw + ''] : GROUNDKEEPING_BY_VZW.val.concat(item.groundskeeping_by_vzw + '' || null) };
                    HAS_FIRE_EXTINGUISHER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: index == 0 ? [item.has_fire_extinguisher] : HAS_FIRE_EXTINGUISHER.val.concat(item.has_fire_extinguisher) };
                    NUM_OF_EXTINGUISHER = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: index == 0 ? [item.num_fire_extinguishers] : NUM_OF_EXTINGUISHER.val.concat(item.num_fire_extinguishers) };
                })
                logger.info('equipment data processing: ', equipmentSitesList.length);
                if (equipmentSitesList.length == 0) {
                    SITE_UUID_EQ_DTL.push(null);
                    SITE_UNID_EQ_DTL.push(null);
                    EQUIPMENT_UUID.push(null);
                    EQUIPMENT_UNID.push(null)
                    EQUIPMENT_TYPE.push(null);
                    IS_EQUIPMENT_AVAILABLE.push(null);
                    LAST_UPDATED_BY_EQ_DTL.push(null);
                    SITE_UUID_EQ_INFO.push(null);
                    SITE_UNID_EQ_INFO.push(null);
                    EQUIPMENT_UNID_EQ_INFO.push(null)
                    EQUIPMENT_UUID_EQ_INFO.push(null);
                    EQUIPMENT_ATTRIBUTE_NAME.push(null);
                    EQUIPMENT_ATTRIBUTE_VALUE.push(null);
                    LAST_UPDATED_BY_EQ_INFO.push(null);
                }

                equipmentSitesList.length > 0 && equipmentSitesList.forEach((i, ind) => {
                    i.equipmentinfo.forEach((eq, eqInd) => {
                        eq = {...eq, "hvac_controller_type": i.hvac_controller_type, "hvac_controller_model": i.hvac_controller_model};         
                        SITE_UUID_EQ_DTL.push(null);
                        SITE_UNID_EQ_DTL.push(i.meta_universalid);
                        EQUIPMENT_UUID.push(null);
                        EQUIPMENT_UNID.push(eq[equipmetUniqId] ? eq[equipmetUniqId] : i.site_id + '-' + eqInd + 'no data from opstracker');
                        EQUIPMENT_TYPE.push(etype);
                        IS_EQUIPMENT_AVAILABLE.push('Y');
                        LAST_UPDATED_BY_EQ_DTL.push(null);

                        Object.keys(eq).forEach((attr, attrInd) => {
                            eq[attr] = eq[attr] ? eq[attr] + '' : null

                            SITE_UUID_EQ_INFO.push(null);
                            SITE_UNID_EQ_INFO.push(i.meta_universalid);
                            EQUIPMENT_UNID_EQ_INFO.push(eq[equipmetUniqId] ? eq[equipmetUniqId] : i.site_id + '-' + eqInd + 'no data from opstracker');
                            EQUIPMENT_UUID_EQ_INFO.push(null);
                            EQUIPMENT_ATTRIBUTE_NAME.push(attr);
                            EQUIPMENT_ATTRIBUTE_VALUE.push(eq[attr]);
                            LAST_UPDATED_BY_EQ_INFO.push(null);
                        })
                    })
                });
                SITE_UUID_EQ_DTL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SITE_UUID_EQ_DTL };
                SITE_UNID_EQ_DTL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SITE_UNID_EQ_DTL };
                EQUIPMENT_UUID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_UUID };
                EQUIPMENT_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_UNID };
                EQUIPMENT_TYPE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_TYPE };
                IS_EQUIPMENT_AVAILABLE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: IS_EQUIPMENT_AVAILABLE };
                LAST_UPDATED_BY_EQ_DTL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LAST_UPDATED_BY_EQ_DTL };

                SITE_UUID_EQ_INFO = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SITE_UUID_EQ_INFO };
                SITE_UNID_EQ_INFO = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SITE_UNID_EQ_INFO };
                EQUIPMENT_UNID_EQ_INFO = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_UNID_EQ_INFO };
                EQUIPMENT_UUID_EQ_INFO = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_UUID_EQ_INFO };
                EQUIPMENT_ATTRIBUTE_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_ATTRIBUTE_NAME };
                EQUIPMENT_ATTRIBUTE_VALUE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_ATTRIBUTE_VALUE };
                LAST_UPDATED_BY_EQ_INFO = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LAST_UPDATED_BY_EQ_INFO };
                output = {};

                /* output['params'] = {SITE_UNID, SITE_ID, SITE_NAME, PS_LOCATION_ID, SITE_PRIORITY, SITE_STATUS, SITE_TYPE, SITE_ONAIR_DATE, 
               SITE_LATITUDE, SITE_LONGITITUDE , SITE_ADDRESS, SITE_CITY, SITE_STATE, SITE_COUNTY, SITE_ZIPCODE, SWITCH, 
               SITE_MANAGER_ID, SITE_MANAGER_NAME, SWITCH_MANAGER_ID, SWITCH_MANAGER_NAME, SITE_TECHID, SITE_TECH_NAME, 
               LAST_ACTIVITY_TRACKER, MARKET, SUB_MARKET,LAST_UPDATED_BY, SITE_UUID_EQ_DTL,SITE_UNID_EQ_DTL, EQUIPMENT_UUID, EQUIPMENT_UNID, EQUIPMENT_TYPE, 
               IS_EQUIPMENT_AVAILABLE, LAST_UPDATED_BY_EQ_DTL,SITE_UUID_EQ_INFO,SITE_UNID_EQ_INFO, EQUIPMENT_UUID_EQ_INFO,EQUIPMENT_UNID_EQ_INFO, EQUIPMENT_ATTRIBUTE_NAME,
               EQUIPMENT_ATTRIBUTE_VALUE, LAST_UPDATED_BY_EQ_INFO}  */
                // callback()             

                let query = queryFactory.fetchQuery('syncSitesList');
                let responseArr = new Array();

                let params = {
                    SITE_UNID, SITE_ID, SITE_NAME, PS_LOCATION_ID, LOCUS_ID, MDG_ID, SITE_PRIORITY, SITE_STATUS, SITE_TYPE, SITE_ONAIR_DATE,
                    SITE_LATITUDE, SITE_LONGITITUDE, SITE_ADDRESS, SITE_CITY, SITE_STATE, SITE_COUNTY, SITE_ZIPCODE, SWITCH,
                    SITE_MANAGER_ID, SITE_MANAGER_NAME, SWITCH_MANAGER_ID, SWITCH_MANAGER_NAME, SITE_TECHID, SITE_TECH_NAME,
                    LAST_ACTIVITY_TRACKER, LAST_UPDATED_BY, MARKET, SUB_MARKET, COMPANY_CODE, TOWER_DAS_VZW_OWNED, TOWER_MANAGED_BY, GROUNDKEEPING_BY_VZW, HAS_FIRE_EXTINGUISHER, NUM_OF_EXTINGUISHER,
                    SITE_UUID_EQ_DTL, SITE_UNID_EQ_DTL, EQUIPMENT_UUID, EQUIPMENT_UNID, EQUIPMENT_TYPE,
                    IS_EQUIPMENT_AVAILABLE, LAST_UPDATED_BY_EQ_DTL,
                    SITE_UUID_EQ_INFO, SITE_UNID_EQ_INFO, EQUIPMENT_UNID_EQ_INFO,
                    EQUIPMENT_ATTRIBUTE_NAME, EQUIPMENT_UUID_EQ_INFO, EQUIPMENT_ATTRIBUTE_VALUE, LAST_UPDATED_BY_EQ_INFO,
                    SITE_DATA_ITEMCOUNT: SITE_ID.val.length
                    , EQUIPMET_DTLS_ITEMCOUNT: SITE_UUID_EQ_DTL.val.length,
                    EQUIPMENT_ATTR_DATA_ITEMCOUNT: EQUIPMENT_ATTRIBUTE_VALUE.val.length
                    , RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
                };

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    logger.info("Syncing the sites query execution completed")
                    if (err) {
                        let errorList = (err + '').split('\n');
                        err = new error("400", "Something went wrong while syncing sites data.Please check the data.", errorList.join('. '));
                        logger.debug("Error in syncing sites data: " + err);
                        logger.info("Error syncing the data")
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                    else {
                        logger.info("Successfully completed syncing the sites")
                        output['syncStatus'] = outbinds
                        callback();
                    }
                }, { rollbackNeeded: true });
            },
        ], (err, result) => {
            if (err) {
                req.query.flag ? callback(null, err) : res.status(err.status).json(output);
            } else {
                req.query.flag ? callback(output) : res.status(200).json(output);
            }
        });
    },
    startMgrEmailSchedulerInternally: function () {
        logger.debug("## CRON ## - Starting PMService Mgr Email Scheduler");
        try {
            mgrEmailNotifySchedule.start();
            logger.info("Starting Mgr EMail Scheduler")
        } catch (error) {
            logger.debug("## CRON ## - Something went wrong while starting Mgr email Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
        }
    },
    stopMgrEmailSchedulerInternally: function (callback) {
        logger.debug("## CRON ## - Stopping PMService Mgr Email Scheduler");
        try {
            mgrEmailNotifySchedule.stop();
            mgrEmailNotifySchedule.destroy();
            logger.info("Successfully stopped and destroyed Mgr Email scheduler")
            callback ? callback('Successfully stopped Mgr Email scheduler', null) : null;
        } catch (error) {
            logger.debug("## CRON ## - Something went wrong while stopping Mgr Email Task Scheduler. ");
            let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
            callback ? callback(null, err) : null;
        }
    },
    starMgrEmailScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Starting PMService MgrEmail Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('MgrEmail')
        if (status && status == 'scheduled') {
            logger.debug("## CRON ## -  MgrEmail Task Scheduler is active ");
            let err = new error('500', 'Internal Server Error', "MgrEmail Task Scheduler is active");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Starting MgrEmail Task Scheduler ");
                mgrEmailNotifySchedule.start();
                logger.info("Starting MgrEmail Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while starting MgrEmail Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to start a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },
    stopMgrEmailScheduler: function (req, res, next) {
        logger.debug("## CRON ## - Stopping PMService MgrEmail Scheduler");
        let output = {};
        let resArray = new Array();

        let status = this.getSchedulerStatus('MgrEmail');
        if (status && status == 'stoped') {
            logger.debug("## CRON ## -  MgrEmail Task Scheduler is already in stopped state. ");
            let err = new error('500', 'Internal Server Error', "MgrEmail Task Scheduler is already in stopped state");
            resArray.push(err);
            output.errors = resArray;
            res.status(500).json(output);
        } else {
            try {
                logger.debug("## CRON ## -  Stopping MgrEmail Task Scheduler ");
                mgrEmailNotifySchedule.stop();
                logger.info("Stopped MgrEmail Scheduler")
                res.status(200).json({ status: "Success" });
            } catch (error) {
                logger.debug("## CRON ## - Something went wrong while stopping MgrEmail Task Scheduler. ");
                let err = new error('500', 'Internal Server Error', "Not able to stop a scheduler");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }
    },

    sendEmailToMgrs: function (req, res, next) {
        let query = queryFactory.fetchQuery('getMgrEmailInfo');
        var output = {};
        var params = {};
        let self = this;
        let isDryRunCheck = false;
        let pmListIdFilter = null
        let email = null;
        let pollCount = 3000;

        if (req) {
            isDryRunCheck = req.query.isDryRunCheck || 'true'

            if (_.isEmpty(isDryRunCheck) || isDryRunCheck == 'undefined' || isDryRunCheck == 'null') {
                var err = new error("400", "Bad Request", "Required param isDryRunCheck cannot be null/undefined");
                output.errors = err;
                return res.status(400).json(output);
            }

            isDryRunCheck ? isDryRunCheck = isDryRunCheck.toLowerCase() : null
            isDryRunCheck == 'true' ? isDryRunCheck = true : (isDryRunCheck == 'false' ? isDryRunCheck = false : isDryRunCheck = true)

            pmListIdFilter = req.query.pmListId || null;
            if (isDryRunCheck) {
                email = req.query.sendEmailTo || null;
                if ((_.isEmpty(email) || email == 'undefined' || email == 'null') && !isDryRunCheck) {
                    logger.debug("## CRON ## - email should be a valid value in API call")
                    var err = new error("400", "Bad Request", "Required param Email cannot be null/undefined");
                    output.errors = err;
                    return res.status(400).json(output);
                }
            } else {
                email = null;
            }
        }
        let dryRunEmail = email;

        if (pmListIdFilter) {
            query = query.replace('where', 'where vl.pm_list_id=' + pmListIdFilter)
        }
        oraUtil.execute(query, {}, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("400", "Not Found", "To be Notified Mgr PM Lists are not found");
                logger.debug("## CRON ## - Error in getting to be Notified mgr PM Lists: " + err);
                output.Error = err;
            }
            else {
                result = JSON.parse(JSON.stringify(result));
                logger.debug("## CRON ## - Retrieved data from MGR_NOTIFY_VIEW:" + result.length);
                let mgrMapper = {};
                result.forEach(i => {
                    let mgrEmail = i.MANAGER_EMAIL.toLowerCase();
                    let mgrData = mgrMapper[mgrEmail] || [];
                    mgrData.push({
                        'NAME': i.PM_LIST_NAME,
                        'PO_NUM': i.PO_NUM,
                        'VENDOR': i.VENDOR_NAME,
                        'PM TYPE': i.PM_TYPE_NAME,
                        'COUNT': i.COUNT
                    })
                    mgrMapper[mgrEmail] = mgrData
                })

                let email = null;
                let outputList = {}
                Object.keys(mgrMapper).forEach((id, index) => {
                    email = null
                    let mgrData = mgrMapper[id];
                    if (!dryRunEmail) {
                        email = [id]
                    } else {
                        email = [dryRunEmail]
                    }

                    let attachmentArray = mgrData;
                    let namesList = {};
                    let poNumList = {};
                    let vendorList = {};
                    namesList = mgrData.map(i => i.NAME).join(',')
                    poNumList = mgrData.map(i => i.PO_NUM).join(',')
                    vendorList = [];
                    mgrData.forEach(i => vendorList.includes(i.VENDOR) ? null : vendorList.push(i.VENDOR));
                    vendorList = vendorList.join(',')

                    let xlsxFile = json2xls(attachmentArray);
                    let buff = Buffer.from(xlsxFile, 'binary');
                    let sitesBase64data = buff.toString('base64');
                    let attachmentsData = []
                    attachmentsData.push({
                        "fileName": 'Sites List',
                        "fileIn64Form": sitesBase64data,
                        "fileExtension": "xlsx"
                    });
                    logger.info("## CRON ## - Sending email to ", email.join(', '))
                    let authHeader = config.app.authHeader;
                    let output = {};
                    let resArray = new Array();

                    var url = config.oneNotificationEmail.url;

                    let body = {
                        "body": `<p>Please refer the below attachment for the sites that are completed by vendors </p>`,
                        "from": "Vendor Portal",
                        "sourceName": "Vendor portal",
                        "transactionId": "Transaction_VP_PMService",
                        "attachments": attachmentsData,
                        "recipients": email,
                        "cc": ["VENDORPORTALDEVEMAILS@one.verizon.com"],
                        "subject": "VP-PM MGR COMPLETED SITES NOTIFICATION"
                    }

                    body.body = `<p>The following PMList sites that are assigned to respective vendors are in completed status</p>
            <p>Please refer the below attachment for the number of sites that are completed</p>
            <table style="border:none;font-weight:bold">
                <tr>
                    <td style="border:none;font-size:medium">***PO #:</td><td style="border:none;color:red;font-size:medium;">${poNumList}</td>
                </tr>
                <tr >
                    <td style="border:none;font-size:medium">***Vendor:</td><td style="border:none;color:red;font-size:medium;">${vendorList}</td>
                </tr>
                <tr>
                    <td style="border:none;font-size:medium">***PO Reference:</td><td style="border:none;color:red;font-size:medium;">${namesList}</td>
                </tr>
            </table>`

                    if (process.env.NODE_ENV !== "production") {
                        body.subject = 'NON PROD- ' + body.subject
                    }
                    var args = {
                        headers: {
                            "Accept": "application/json",
                            "Content-Type": "application/json",
                            "Authorization": config.oneNotificationEmail.token
                        },
                        data: body
                    };

                    restClient.post(url, args, function (resdata) {
                        let resp = JSON.stringify(resdata);
                        logger.debug("## CRON ## - Email sent" + resp);
                        logger.info('PM Notification  mail sent');
                        logger.info("## CRON ## -  Sent Recv status email for vendor :" + body.recipients.join());
                        outputList[id] = 'success'
                        if (Object.keys(mgrMapper).length - 1 == index) {
                            res ? res.status(200).json({ outputList }) : null
                        }
                    }, function (err) {
                        outputList[id] = 'failed'
                        logger.info("## CRON ## -  Something went wrong while sending status email for vendor :" + id + ' : ' + err);
                        res ? res.status(400).json({ error: err }) : null
                    });
                })

            }
        }
        );

    },

    sendCompletedEmailToBuyersMgrs: function (req, res, next) {
        let query = queryFactory.fetchQuery('getCompletedSitesInfo');
        var output = {};
        var params = {};
        let self = this;
        let isDryRunCheck = false;
        let pmListIdFilter = null
        let email = null;
        if (req) {
            isDryRunCheck = req.query.isDryRunCheck || 'true'

            if (_.isEmpty(isDryRunCheck) || isDryRunCheck == 'undefined' || isDryRunCheck == 'null') {
                var err = new error("400", "Bad Request", "Required param isDryRunCheck cannot be null/undefined");
                output.errors = err;
                return res.status(400).json(output);
            }

            isDryRunCheck ? isDryRunCheck = isDryRunCheck.toLowerCase() : null
            isDryRunCheck == 'true' ? isDryRunCheck = true : (isDryRunCheck == 'false' ? isDryRunCheck = false : isDryRunCheck = true)

            pmListIdFilter = req.query.pmListId || null;
            if (isDryRunCheck) {
                email = req.query.sendEmailTo  || null;
                if ((_.isEmpty(email) || email == 'undefined' || email == 'null') && !isDryRunCheck) {
                    logger.debug("## CRON ## - email should be a valid value in API call")
                    var err = new error("400", "Bad Request", "Required param Email cannot be null/undefined");
                    output.errors = err;
                    return res.status(400).json(output);
                }
            } else {
                email = null;
            }
        }
        let dryRunEmail = email;

        if (pmListIdFilter) {
            query = query + ' where pm_list_id=' + pmListIdFilter;
        }
        oraUtil.execute(query, {}, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("400", "Not Found", "To be Notified PM Lists are not found");
                logger.debug("## CRON ## - Error in getting to be Notified PM Lists: " + err);
                output.Error = err;
            }
            else {
                result = JSON.parse(JSON.stringify(result));
                logger.debug("## CRON ## - Retrieved data" + result.length);
                let mgrMapper = {};
                result.forEach(i => {
                    let buyerEmail = i.BUYER_EMAIL && i.BUYER_EMAIL.toLowerCase();
                    let mgrData = mgrMapper[buyerEmail] || [];
                    mgrData.push({
                        'PM_LIST_NAME': i.PM_LIST_NAME,
                        'PM_TYPE': i.PM_TYPE_NAME,
                        'MANAGER':i.MANAGER,
                        'BUYER': i.BUYER,
                        'PM_LOCATION_NAME':i.PM_LOCATION_NAME,
                        'MDGLC':i.MDG_ID,
                        'PS_LOCATION_ID':i.PS_LOCATION_ID,
                        'LINE':i.LINE_NUMBER,
                        'PM_ITEM_STATUS':i.PM_ITEM_STATUS,
                        'PO_NUM': i.PO_NUM,
                        'S4_PO_NUM':i.S4_PO_NUM ? i.S4_PO_NUM : "",
                        'MANAGER_EMAIL':i.MANAGER_EMAIL
                    })
                    mgrMapper[buyerEmail] = mgrData
                })  
                
                              
                let email = null;
                let outputList = {}
                Object.keys(mgrMapper).forEach((id, index) => {
                    email = null
                    let mgrData = mgrMapper[id];
                    let noOfSites = mgrData.length;
                    if (!dryRunEmail) {
                        email = [id]
                    } else {
                        email = [dryRunEmail]
                    }
                    let mgrEmail = mgrData[0] && mgrData[0].MANAGER_EMAIL;
                    mgrData.forEach(e=> delete e.MANAGER_EMAIL)
                    delete mgrData[0].MANAGER_EMAIL;
                    let attachmentArray = mgrData;
                    let namesList = {};
                    let pmTypes = {};
                    pmTypes = mgrData.map(i => i.PM_TYPE);
                    pmTypes = [...new Set(pmTypes)].join(',');
                   let poNumList = mgrData.map(i => i.PO_NUM);
                   poNumList = [...new Set(poNumList)].length
                    
                    let xlsxFile = json2xls(attachmentArray);
                    let buff = Buffer.from(xlsxFile, 'binary');
                    let sitesBase64data = buff.toString('base64');
                    let attachmentsData = []
                    attachmentsData.push({
                        "fileName": 'Sites List',
                        "fileIn64Form": sitesBase64data,
                        "fileExtension": "xlsx"
                    });
                    logger.info("## CRON ## - Sending email to ", email.join(', '))
                    let authHeader = config.app.authHeader;
                    let output = {};
                    let resArray = new Array();

                    var url = config.oneNotificationEmail.url;

                    let body = {
                        "body": `<p>Please refer the below attachment for the sites that are completed</p>`,
                        "from": "Vendor Portal",
                        "sourceName": "Vendor portal",
                        "transactionId": "Transaction_VP_PMService",
                        "attachments": attachmentsData,
                        "recipients": email,
                        "cc": dryRunEmail ? email : mgrEmail == id ? ["VENDORPORTALDEVEMAILS@one.verizon.com"] : [mgrEmail],
                        "subject": "VP-PM COMPLETED SITES NOTIFICATION"
                    }

                    body.body = `<p>Following is the summary of PMList sites completed till ${moment().format('MM/DD/YYYY')}</p>
            <p>Please refer the below attachment for details of sites that are completed</p>
            <table style="border:none;font-weight:bold">
                <tr>
                    <td style="border:none;font-size:medium">***No of Sites Completed:</td><td style="border:none;color:red;font-size:medium;">${noOfSites}</td>
                </tr>
                <tr >
                    <td style="border:none;font-size:medium">***PM Types:</td><td style="border:none;color:red;font-size:medium;">${pmTypes}</td>
                </tr>
                <tr>
                    <td style="border:none;font-size:medium">***Number of POs:</td><td style="border:none;color:red;font-size:medium;">${poNumList}</td>
                </tr>
            </table>`

                    if (process.env.NODE_ENV !== "production") {
                        body.subject = 'NON PROD- ' + body.subject
                    }
                    var args = {
                        headers: {
                            "Accept": "application/json",
                            "Content-Type": "application/json",
                            "Authorization": config.oneNotificationEmail.token
                        },
                        data: body
                    };
                 

                    restClient.post(url, args, function (resdata) {
                        let resp = JSON.stringify(resdata);
                       
                        logger.debug("## CRON ## - Email sent" + resp);
                        logger.info('PM Notification  mail sent');
                        outputList[id] = 'success'
                        if (Object.keys(mgrMapper).length - 1 == index) {
                            res ? res.status(200).json({ outputList }) : null
                        }
                    }, function (err) {
                        outputList[id] = 'failed'
                        logger.info("## CRON ## -  Something went wrong while sending status email:" + id + ' : ' + err);
                        res ? res.status(400).json({ error: err }) : null
                    });
                })

            }
        }
        );

    },
  
    resyncHvacSitesData: function (req, res, next) {
        logger.debug("## VP ## => Getting data :");
        var query = queryFactory.fetchQuery('resyncHvacSitesData');
        let output = {};
        let params = {};
        let resArray = new Array();
        let self = this;
        var completedManagers = [];
        let syncObject = [];
        let count = 0;
        async.series([
            (callback) => {
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err || result.length == 0) {
                        err = new error("500", "Internal Server Error", "Error while getting data from table");
                        logger.info("Error while getting data: " + err);
                        resArray.push(err);
                        output.error = resArray;
                        callback(err)
                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        syncObject = result && result.length > 0 ? result.map(s => {
                            return {
                                market: s.MARKET,
                                submarket: s.SUB_MARKET,
                                mgrId: s.MANAGER_ID,
                                pmType: 'hvac',
                                location: 'SITE'
                            }
                        }) : []

                        logger.info('syncing sites with the folowing data', syncObject)
                        count = syncObject.length
                        syncObject.forEach(i => {
                            let req = {};
                            req.query = i;
                            req.query.flag = true
                            self.syncSitesData(req, res, function (data, err) {
                                if (data) {
                                    logger.info('Successfully synced sites for manager: ' + i.mgrId)
                                    completedManagers.push({ ...i, 'status': 'COMPLETED' })
                                    completedManagers.length == count ? callback() : null
                                }
                                else {
                                    logger.info('No sites are returned for manager: ' + i.mgrId)
                                    completedManagers.push({ ...i, 'status': err.detail })
                                    completedManagers.length == count ? callback() : null
                                }
                            })

                        });

                    }
                });
            },
            (callback) => {
                query = queryFactory.fetchQuery('updateSyncStatus');
                let updateCount = completedManagers.length;

                completedManagers.forEach(i => {
                    params = {
                        MARKET: i.market,
                        SUB_MARKET: i.submarket,
                        MANAGER_ID: i.mgrId,
                        STATUS: i.status
                    }
                    oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                        updateCount = updateCount - 1;
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error updating Sync status");
                            logger.info("Error in updating Sync status : " + err);
                            responseArr.push(err);
                            output.error = responseArr;
                        } else {
                            logger.info(`${outbinds}, ${rowsAffected}, ${result}`)
                            logger.info("successfully updated Sync status : " + i.mgrId);
                            updateCount == 0 ? callback() : null
                        }
                    }, { rollbackNeeded: true });
                })
            }
        ], (err, result) => {
            if (err) {
                let Err = new error('500', 'Internal server error', err);
                logger.error(Err);
                res.status(500).json(output);
            } else {
                return res.status(200).json({ 'count': completedManagers.length, 'result': completedManagers.length > 0 ? completedManagers : [] });
            }
        });
    },
    /**
     * Automated Healthcheck polling for Post check from IOP
     */

    getHealthCheckPoll: function (req, res, next) {
        let site_unid_query = queryFactory.fetchQuery('getSiteUnidForHealthcheck')
        let updateHealthCheckStatus = queryFactory.fetchQuery('updateHealthCheckStatus')
        let updatePcHcResult = queryFactory.fetchQuery('updatePcHcResult')
        let getGcUserIdForHC = queryFactory.fetchQuery('getGcUserIdForHC')
        let params = {}
        let url = ''
        oraUtil.execute(site_unid_query, {}, function (err, result) {
            if (err) {
                logger.info("## HC POLLING ## Error in getting siteunid for healthcheck polling for the day", err);
                err = new error("500", "Internal Server Error", "Error getting the SiteUnid for healthcheck polling");
            } else if (result && result.length > 0) {
                let siteUnid = [... new Set(result.map(item => item.SITE_UNID))]
               siteUnid = req && req.params && req.params.siteid ? siteUnid.filter(i => i === req.params.siteid.toString()) : siteUnid
                let date = new Date();
                let currentDate = date.getFullYear() + '-' + `${date.getMonth() + 1}` + '-' + `${date.getDate()}`;
                let url = ''
                siteUnid.forEach(site_unid => {
                    url = config.iopServiceUrl + `/site/${site_unid}/enodeb/healthcheck/?start_date=${currentDate}&end_date=${currentDate}`
                    let args = {
                        params: {
                        }
                    }
                    restClient.get(url, args, function (data, response) {
                        logger.info(`## Healthcheck history  ## => API successfully triggered for: ${siteUnid}`)
                        if (data && response.statusCode == 200) {
                            logger.info(`## HC POLLING ## Successfully received data from the healthcheck history`)
                            let healthcheck = data && data
                            async.series([
                                (callback) => {
                                    if (healthcheck && healthcheck.enodeb_healthcheck && healthcheck.enodeb_healthcheck.length > 0) {
                                        healthcheck.enodeb_healthcheck.forEach(res => {
                                                params = {
                                                    req_type: res.req_type || '',
                                                    request_id: res.request_id,
                                                    status: res.status || '',
                                                }
                                                oraUtil.execute(updateHealthCheckStatus, params, function (err, result, outbinds, rowsAffected) {
                                                    if (err) {
                                                        logger.info("## HC POLLING ## Error in updating status for Health check . Error: ", err);
                                                        err = new error("500", "Internal Server Error", "Error while updating Status for Health check ");
                                                    } else {
                                                        logger.info(`${outbinds}, ${rowsAffected}, ${result}`)
                                                    }
                                                })
                                        })
                                        callback();
                                    }
                                    else {
                                        callback();
                                    }
                                },
                                (callback) => {
                                    if (healthcheck && healthcheck.enodeb_healthcheck && healthcheck.enodeb_healthcheck.length > 0) {
                                        let length = 0;
                                        let postChecks= healthcheck.enodeb_healthcheck.filter(res => res.req_type.toUpperCase() === 'POST-CHECK' && ['COMPLETED','COMPLETED WITH ERRORS'].includes(res.status.toUpperCase()));
                                        postChecks.forEach(res => {
                                            length += 1;
                                                let parms = {
                                                    'request_id': res.request_id
                                                }
                                                oraUtil.execute(getGcUserIdForHC, parms, function (err, result) {
                                                    if (err) {
                                                        logger.info("## HC POLLING ## Error in getting gcuserid for Health check for the day", err);
                                                        err = new error("500", "Internal Server Error", "Error getting the gcuserid for Health check polling");
                                                    } else {
                                                        if (result && result.length > 0) {
                                                            let userId = result[0].USER_ID;
                                                            let osw_request_id = result[0].SECTOR_LOCK_UNLOCK_REQ_ID;
                                                            let WORK_REQUEST_ID = result[0].WORK_REQUEST_ID;
                                                            let post_hc_result= result[0].POST_HC_RESULT

                                                            if (userId && userId.trim().length !== 0 && post_hc_result == null) {
                                                                url = `${config.notifyServiceUrl}/notify/slrLockUnlock`
                                                                let args = {
                                                                    data: 
                                                                    {
                                                                        "login_id": userId,
                                                                        "workOrderId": null,
                                                                        "projectNumber": WORK_REQUEST_ID,
                                                                        "oswRequestId": osw_request_id,
                                                                        "status": res.status || '',
                                                                        "message": `${res.request_id}-${res.req_type} is completed`
                                                                    },
                                                                    headers: {
                                                                        "Accept": "application/json",
                                                                        "Content-Type": "application/json",
                                                                    }
                                                                }
                                                                restClient.post(url, args, function (data, response) {
                                                                    if (data && response.statusCode == 200) {
                                                                        logger.info(`## HC POLLING ## Successfully sent for notification system ${data}`)
                                                                    }
                                                                    else {
                                                                        logger.info(`## HC POLLING ## Notification not sent for the status update`)
                                                                    }
                                                                })
                                                            }
                                                            else {
                                                                logger.info('## HC POLLING ## Did not get the user id so not sending the notification' + res.request_id)
                                                            }
                                                        }
                                                        else {
                                                            logger.info('## HC POLLING ## Did not find user id for notification')
                                                        }
                                                    }
                                                })
                                        })
                                        if(length == postChecks.length) {callback();}
                                    }
                                    else {
                                        callback()
                                    }
                                },
                                (callback) => {
                                    if (healthcheck && healthcheck.enodeb_healthcheck && healthcheck.enodeb_healthcheck.length > 0) {
                                        let postChecks= healthcheck.enodeb_healthcheck.filter(res => res.req_type.toUpperCase() === 'POST-CHECK' && ['COMPLETED','COMPLETED WITH ERRORS'].includes(res.status.toUpperCase()));
                                        postChecks.forEach(res => {
                                                if (res.req_type && res.req_type.toUpperCase() === 'POST-CHECK') {
                                                    url = config.iopServiceUrl + `/site/enodeb/healthcheck/request/${res.request_id}`
                                                    let args = {
                                                        params: {
                                                        }
                                                    }
                                                    restClient.get(url, args, function (data, response) {
                                                        logger.info(`## Healthcheck summary detail ## => API successfully triggered for: ${res.request_id}`)
                                                        if (data && response.statusCode === 200) {
                                                            logger.info(`## HC POLLING ## Successfully received data for summary call for post healthcheck`)
                                                            let pHcresult = ''
                                                            if(data && data.enodeb_healthcheck_result && data.enodeb_healthcheck_result.status === "Completed with Errors"){
                                                                pHcresult = 'Failed'
                                                            }
                                                            if (data && data.enodeb_healthcheck_result && data.enodeb_healthcheck_result.summary && data.enodeb_healthcheck_result.summary.length > 0) {
                                                                data.enodeb_healthcheck_result.summary.forEach(ress => {
                                                                    ress.data.forEach((result, index) => {
                                                                        if (result.color && result.color.toUpperCase() === "RED") {
                                                                            pHcresult = 'Failed'
                                                                        }
                                                                        if (pHcresult != 'Failed' && index + 1 == ress.data.length) {
                                                                            pHcresult = 'Passed'
                                                                        }
                                                                    })
                                                                })
                                                                let params = {
                                                                    pHcresult: pHcresult,
                                                                    request_id: res.request_id
                                                                }
                                                                oraUtil.execute(updatePcHcResult, params, function (err, result, outbinds, rowsAffected) {
                                                                    if (err) {
                                                                        logger.info("## HC POLLING ## Error in updating status for lock/unlock. Error: " + err);
                                                                        err = new error("500", "Internal Server Error", "Error while updating Status for Lock/Unlock ");
                                                                    } else {
                                                                        logger.info(`${outbinds}, ${rowsAffected}, ${result}`)
                                                                    }
                                                                })
                                                            }
                                                            else {
                                                                logger.info(`## HC POLLING ## Summary not received for the healthcheck`)
                                                            }

                                                        }
                                                        else {
                                                            logger.info(`## HC POLLING ## Error received for the summary call for the healthcheck polling`)
                                                        }
                                                    })
                                                }
                                                else {
                                                    logger.info(`## HC POLLING ## Data received is a precheck`);
                                                }
                                        })

                                        callback();
                                    }
                                    else {
                                        callback();

                                    }

                                }
                            ])
                        }

                        else {
                            logger.info(`## HC POLLING ## Error received while Health check history IOP call`)
                        }
                    })


                })
                res ? res.status(200).json({'message':'SUCCESS'}) : null

            }
            else {
                logger.info(`## HC POLLING ## :No siteunid for HC polling`)
                res ? res.status(400).json({'message':'No site Unids found for polling process'}) : null
            }
        })

    },
    /**
    * Automated SLR polling for Sector Lock/Unlock from IOP
    */
    getLockUnlockPoll: function (req, res, next) {
        let site_unid_query = queryFactory.fetchQuery('getSiteUnidForLockUnlock')
        let updateSlrStatus = queryFactory.fetchQuery('updateSlrStatus')
        let updateReasonForSlr = queryFactory.fetchQuery('updateReasonForSlr')
        let getGcUserId = queryFactory.fetchQuery('getGcUserId')
        //fetch sites having locks/unlocks in New,In Progress and active sector
        oraUtil.execute(site_unid_query, {}, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error getting the SiteUnid for Lock/Unlock polling");
                logger.info("Error in getting siteunid for Lock/Unlock for the day", err);
            }
            else {
                let siteUnid = [... new Set(result.map(item => item.SITE_UNID))]
                if (siteUnid && siteUnid.length > 0) {
                    let date = new Date();
                    let currentDate = date.getFullYear() + '-' + `${date.getMonth() + 1}` + '-' + `${date.getDate()}`;
                    let url = ''
                    siteUnid.forEach(site_unid => {
                        url = config.iopServiceUrl + `/site/${site_unid}/enodeb/radiolock/?start_date=${currentDate}&end_date=${currentDate}`
                        let args = {
                            params: {
                                "startdate": currentDate,
                                "enddate": currentDate
                            }
                        }
                        let lockIdsToNotify = [];
                        restClient.get(url, args, function (data, response) {
                            logger.info(`## Sector Lock/Unlock History ## => API successfully triggered for: ${site_unid}`)
                            if (data && response.statusCode == 200) {
                                let radiolock = data
                                async.series([
                                    (callback) => {
                                        //trigger notification for completed locks
                                        if (radiolock && radiolock.radio_locks && radiolock.radio_locks.length > 0) {
                                            let count = 0;
                                            let latestReq = radiolock.radio_locks
                                            latestSector = latestReq.length >0 && new Date(latestReq[0].created_on) || ''; // change to request id when multinodes logic change
                                            latestReq.forEach(res => {
                                                if (!_.isEmpty(res.osw_request_id.LOCK_UNLOCK_REQ_ID) && res.osw_request_id.LOCK_UNLOCK_REQ_ID != 'undefined' && res.osw_request_id.LOCK_UNLOCK_REQ_ID != 'null' && res.osw_request_id.LOCK_UNLOCK_REQ_ID.trim().length !== 0) {
                                                    let parms = {
                                                        'osw_request_id': res.osw_request_id.LOCK_UNLOCK_REQ_ID
                                                    }
                                                    oraUtil.execute(getGcUserId, parms, function (err, result) {
                                                        if (err) {
                                                            err = new error("500", "Internal Server Error", "Error getting the gcuserid for Lock/Unlock polling");
                                                            logger.info("Error in getting gcuserid for Lock/Unlock for the day", err);
                                                        }
                                                        else if(result && result.length > 0){
                                                            count += 1;
                                                            let gcUserId = result[0].GC_USER_ID;
                                                            let work_order_id = result[0].WORK_ORDER_ID;
                                                            let slrStatus = result[0].REQUEST_STATUS;
                                                            lockIdsToNotify = [...new Set(result.map(r => r.LOCK_UNLOCK_ACTION_REQ_ID))];
                                                            //send notification only for latest sectors
                                                            let created = new Date(res.created_on);
                                                            /**
                                                             commenting notifications since iop is pushing
                                                            if (['COMPLETED','FAILED','COMPLETED WITH ERRORS'].includes(res.status.toUpperCase()) && gcUserId && gcUserId.trim().length !== 0 && lockIdsToNotify.includes(res.request_id.toString()) && slrStatus && slrStatus.toUpperCase() === 'AUTO' && latestSector.getTime() === created.getTime()) {
                                                                url = `${config.notifyServiceUrl}/notify/slrLockUnlock`
                                                                let args = {
                                                                    data: 
                                                                    {
                                                                        "login_id": gcUserId,
                                                                        "workOrderId": null,
                                                                        "projectNumber": work_order_id,
                                                                        "oswRequestId": res.osw_request_id.LOCK_UNLOCK_REQ_ID,
                                                                        "status": res.status || '',
                                                                        "message": `${res.osw_request_id.LOCK_UNLOCK_REQ_ID}-${res.radio_unit}-${res.lock_type} is completed`
                                                                    },
                                                                    headers: {
                                                                        "Accept": "application/json",
                                                                        "Content-Type": "application/json",
                                                                    }
                                                                }
                                                                restClient.post(url, args, function (data, response) {
                                                                    if (data && response.statusCode == 200) {
                                                                        logger.info(`Successfully sent for notification system ${gcUserId}`)
                                                                    }
                                                                    else {
                                                                        logger.info(`Notification not sent for the status update` + res.osw_request_id.LOCK_UNLOCK_REQ_ID)
                                                                    }
                                                                })
                                                            }
                                                            else {
                                                                console.log('Did not get the user id so not sending the notification or lock is still pending')
                                                            }**/
                                                            if(count == 1) {callback();}
                                                        }
                                                    })
                                                }

                                            })
                                        }
                                        else {
                                            callback();
                                        }
                                    },
                                    (callback) => {
                                        if (radiolock && radiolock.radio_locks && radiolock.radio_locks.length > 0) {
                                            let updateReqs = radiolock.radio_locks.filter(res => lockIdsToNotify.includes(res.request_id.toString()));
                                            updateReqs.forEach(res => {
                                                if (!_.isEmpty(res.osw_request_id.LOCK_UNLOCK_REQ_ID) && res.osw_request_id.LOCK_UNLOCK_REQ_ID != 'undefined' && res.osw_request_id.LOCK_UNLOCK_REQ_ID != 'null' && res.osw_request_id.LOCK_UNLOCK_REQ_ID.trim().length !== 0) {
                                                    let params = {
                                                        action: res.lock_type,
                                                        status: res.status,
                                                        action_id: res.request_id.toString()
                                                    }
                                                    oraUtil.execute(updateSlrStatus, params, function (err, result, outbinds, rowsAffected) {
                                                        if (err) {
                                                            err = new error("500", "Internal Server Error", "Error while updating Status for Lock/Unlock Poll");
                                                            logger.info("Error in updating status for lock/unlock. Error: " + err);
                                                        } else {
                                                            logger.info(`Updated the Status for Lock/Unlock Poll ${outbinds}, ${rowsAffected}, ${result}`)
                                                        }
                                                    })
                                                }
                                            })
                                            callback();
                                        }
                                        else {
                                            callback();
                                        }
                                    },
                                    (callback) => {
                                        if (radiolock && radiolock.radio_locks && radiolock.radio_locks.length > 0) {
                                            let updateReqs = radiolock.radio_locks.filter(res => lockIdsToNotify.includes(res.request_id.toString()));
                                            updateReqs.forEach(res => {
                                                if (res.status && res.status.toUpperCase() == 'FAILED') {
                                                    url = config.iopServiceUrl + `/site/radiolock/request/${res.request_id}`
                                                    let args = {
                                                        params: {
                                                        }
                                                    }
                                                    restClient.get(url, args, function (data, response) {
                                                        logger.info(`## Sector Lock/Unlock detail ## => API successfully triggered for: ${res.osw_request_id}`)
                                                        if (data && response.statusCode == 200) {
                                                            let params = {
                                                                reason: data.radio_locks.result.output.join(),
                                                                action_id: res.request_id
                                                            }
                                                            oraUtil.execute(updateReasonForSlr, params, function (err, result, outbinds, rowsAffected) {
                                                                if (err) {
                                                                    err = new error("500", "Internal Server Error", "Error while updating Status for Lock/Unlock ");
                                                                    logger.error("Error in updating status for lock/unlock. Error: " + err);
                                                                } else {
                                                                    logger.info(`Updated the reason for failure in Lock/Unlock Poll ${outbinds}, ${rowsAffected}, ${result}`)
                                                                }
                                                            })
                                                        }
                                                        else {
                                                            logger.error(`Error while receiving Lock details call ${data.toString()}`)
                                                        }

                                                    })
                                                }
                                            })
                                            callback();
                                        }
                                        else {
                                            callback();
                                        }
                                                    }

                                ])

                            }
                            else {
                                logger.info(`Data received successfully for lock history`)
                            }
                        })

                    })
                    res ? res.status(200).json({'message':'SUCCESS'}) : null

                }
            }
        })
    }

}
if (!runPollJob) {
    cronJobs.stopEmailSchedulerInternally();
    cronJobs.stopPollSchedulerInternally();
    cronJobs.stopWeeklyPollSchedulerInternally();
    cronJobs.stopVendorEmailSchedulerInternally();
    cronJobs.stopMgrEmailSchedulerInternally();
    // cronJobs.stopSitesSyncSchedulerInternally();
}

module.exports = cronJobs
