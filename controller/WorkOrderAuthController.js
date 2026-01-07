var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
//const { logger } = require('express-winston');
var vwoModel = require(rootdir + '/model/VWRSModel');
var queryFactory = require('../dao/ProcedureQueryFactory');
var vendorForm = require(rootdir + '/model/VendorWorkOrderForm');
let redisController = require('../controller/redisController')

module.exports = {
    getWoDetails: function (req, res, next) {
        logger.debug("## WO Details ## => Getting WODetails by authorization :");
        let output = {};
        let resArray = new Array();

        let vendorId = '596'//req.params.vendorId || null;
        let startdt = moment().subtract(7, 'd').format('YYYY-MM-DD');//req.query.startdt || null;
        let enddt = moment().format('YYYY-MM-DD')//req.query.enddt || null;
        let recordType = 'SITE'//req.query.recordType || null;
        let includeAllPending = 1//req.query.includeAllPending || null;
        let includePendingApproval = 1//req.query.includePendingApproval || null;

        let url = config.iopServiceUrl + "/workorder/vendor/" + vendorId + "/vendorDetails";

        var authorization = req.header('Authorization') || null;

        if (!(vendorId || startdt || enddt || recordType || includeAllPending || includePendingApproval)) {
            logger.debug("## WO Details ## => Invalid request data ");
            let err1 = new error("400", "Invalid request", "Please pass a valid request params");
            resArray.push(err1);
            output.errors = resArray;
            res.status(400).json(output)
        }

        if (!(authorization)) {
            logger.debug("## WO Details ## => Invalid token data ");
            let err1 = new error("400", "Invalid request", "Please pass a valid token");
            resArray.push(err1);
            output.errors = resArray;
            res.status(400).json(output)
        } else {
            authorization = new Buffer(authorization + '', 'base64').toString('ascii');

            let authorized = (authorization == config.woAuth);

            if (authorized) {
                var args = {
                    parameters: {
                        startdt,
                        enddt,
                        recordType: recordType.toUpperCase(),
                        includeAllPending,
                        includePendingApproval
                    },
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json",
                        "IOPUSERID": "vp0ticunni01"
                    }
                };

                restClient.get(url, args, function (data, response) {
                    logger.debug("## IOP ## => Data Retrived :");
                    if (data && data.vendor_wo_details) {
                        data.vendor_wo_details = data.vendor_wo_details.map(i => {
                            delete i.next_step;
                            delete i.po_number;
                            delete i.po_status;
                            delete i.po_rcpt_status;
                            delete i.approved_total;
                            delete i.bypass_approval;
                            delete i.bypass_quotes;
                            delete i.meta_universalid;
                            delete i.site_unid;
                            delete i.tech_id;
                            delete i.techmanager_id;
                            delete i.techdirector_id;
                            delete i.techmanager_name;
                            delete i.quoteitems;
                            delete i.vendor_status_by;
                            delete i.vendor_status_date;

                            return i;
                        })
                        let opsData = data;
                        return res.status(200).json(opsData);
                    } else {
                        logger.debug("## WO ## => No data found for the vendor and date range ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned data for vendor and date range");
                        resArray.push(err);
                        output.errors = resArray;
                        res.status(500).json(output);
                    }
                }, function (err) {
                    logger.debug("## IOP ## => Something went wrong while fetching the data for the vendor and date range ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the data for the vendor and date range");
                    resArray.push(err1);
                    output.errors = resArray;
                    res.status(500).json(output);
                });
            } else {
                logger.debug("## WO Details ## => Invalid username/password data ");
                let err1 = new error("400", "Invalid request", "Please pass a valid username and password");
                resArray.push(err1);
                output.errors = resArray;
                res.status(400).json(output)
            }
        }
    },
    getVendorWOForUser: function (req, res, next) {
        let authHeader = config.app.authHeader;
        let vendorId = req.params.vendorId;
        let output = {};
        let resArray = new Array();
        let erpFlag = config.PMList.erpjob
        let siteOrSwitch = req.query.recordType ? req.query.recordType : "SITE";
        let ps_location_id = ''
        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == 'null') {
            let err = new error("400", "Bad Request", "Required field vendor Id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let today = moment.utc();
        let startdate = (req.query.startdt) ? req.query.startdt : moment(today).subtract(1, 'y').format('YYYY-MM-DD');
        let enddate = (req.query.enddt) ? req.query.enddt : moment(today).add(1, 'y').format('YYYY-MM-DD');
        var url = "";
        if(routeToIop == "Y"){
           url = `${config.iopServiceUrl}/vwrs/vendor/dashboard/${siteOrSwitch}`
        }else{
            url = config.opsTrackerService.url;
        }
        var args = {
            parameters: {
                api_recordtype: "custom_IOP_VRWO_Dashboard",
                vendorid: vendorId,
                recordtype: req.query.recordType ? req.query.recordType : "SITE",
                includeclosed: true,
                includequotes: 1,
                startdate: startdate,
                enddate: enddate,
            },
            headers: {
                "Accept": "application/json",
                "Authorization": authHeader,
                "Content-Type": "application/json",
                'Cache-Control': 'no-cache',
                IOPUSERID: req.get('IOPUSERID')

            }
        };
        if (req.query.includeAllPending && req.query.includeAllPending != null) {
            args.parameters.includeallpending = req.query.includeAllPending
        }
        if (req.query.includePendingApproval && req.query.includePendingApproval != null) {
            args.parameters.includeportalpendingapproval = req.query.includePendingApproval
        }
        if (req.query.mdgId && req.query.mdgId != 'null' && req.query.mdgId != 'undefined') {
            args.parameters['mdg_id'] = req.query.mdgId
        } 
        async.series([
            function (callback) {
                logger.info("Getting the listItems from OpsTracker")
                let flag = false
                restClient.get(url, args, function (data, response) {
                    if (data && data.data && data.data.listitems && data.data.listitems.length > 0 && flag == false) {
                        logger.info("Successfully retrived the listItems from OpsTracker")
                        let opsData = data.data.listitems;
                        output.vendor_wo_details = new vwoModel(opsData, null);
                        return res.status(200).json(output);
                    } else if (flag == false) {
                        logger.info(" No data found for the vendorId ");
                        output.vendor_wo_details = [];
                        return res.status(200).json(output);
                    }
                }, function (err) {
                    if (flag == false) {
                        logger.error(`Error occured while fetching listItems from OpsTracker ${err}`)
                        let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the VWOs");
                        resArray.push(err1);
                        output.errors = resArray;
                        res.status(500).json(output);
                        callback()
                    }
                });
                function task() {
                    if (!output || Object.keys(output).length <= 0) {
                        logger.error("Error while fetching listItems from OpsTracker. Error: The request took long to fetch")
                        flag = true
                        let err1 = new error("500", "Request timeout error", "The request took long to fetch the VWOs");
                        resArray.push(err1);
                        output.errors = resArray;
                        return res.status(500).json(output);
                    }
                }
                req.query.mdgId && req.query.mdgId != 'null' && req.query.mdgId != 'undefined' && setTimeout(task, 55000);
            }
        ])
    },
    
    getWoTypes: function (req, res, next) {
        let woTypeName = req.query.name;
        let resArray = [];
        let output = {};
        let url = "";
        if(routeToIop == "Y"){
         url = `${config.iopServiceUrl}/vwrs/keyword/name?name=${woTypeName}` 
        }
        else{
        url = config.opsTrackerService.workOrderUrl + '?name=' + woTypeName;
        }
        let authHeader = config.app.authHeader;

        logger.info('url', url);
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": authHeader,
                "IOPUSERID": req.get('IOPUSERID')
            }
        }

        restClient.get(url, args, function (data, response) {
            if (data && data.data && data.data.WORKORDER_WORKTYPE && data.data.WORKORDER_WORKTYPE.choices && data.data.WORKORDER_WORKTYPE.choices.length > 0) {
                return res.status(200).json(data);
            }
            else {
                logger.debug("## IOP ## => No work types found");
                let err = new error('404', 'Internal Server Error', "WorkTypes were not found");
                resArray.push(err);
                output.errors = resArray;
                res.status(404).json(output);
            }

        }, function (err) {
            logger.debug("## IOP ## => Something went wrong while fetching the data for the work types");
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the data for the work types");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },
    getWoScope: function (req, res, next) {
        let woStype = req.query.stype;
        let resArray = [];
        let output = {};
        let url = config.opsTrackerService.workScopeUrl + '?stype=' + woStype;
        let authHeader = config.app.authHeader;

        logger.info('url', url);
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": authHeader
            }
        }

        restClient.get(url, args, function (data, response) {
            if (data && data.data) {
                return res.status(200).json(data);
            }
            else {
                logger.info("## IOP ## => No service type found");
                let err = new error('404', 'Internal Server Error', "Service types were not found");
                resArray.push(err);
                output.errors = resArray;
                res.status(404).json(output);
            }

        }, function (err) {
            logger.debug("## IOP ## => Something went wrong while fetching the data for service type");
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the data for service type");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },

    updateVendorWorkOrder: function (req, res, next) {
        var output = {};
        var resArray = new Array();
        var form = new vendorForm(req);
        var errors = form.validate();
        var body = req.body?.vendor_wo;
        let wo_unid = body.vendor_wo_unid ? body.vendor_wo_unid : null ;
        if (errors.length > 0) {
            output.errors = errors;
            return res.status(400).json(output);
        }
        var args = form.getUpdateParams();
        var url = "";
        if(routeToIop == "Y"){
            url = `${config.iopServiceUrl}/vwrs/${wo_unid}?retrieve=workorder_id`
        }else{
            url = config.opsTrackerService.recordurl;
        }
        restClient.put(url, args, function (data, response) {
            if (data && data.resultcode == 0) {
                    logger.debug("Vendor WO updated successfully ");
                    output.message = "Vendor WO updated successfully";
                    output.vendor_wo = req.body.vendor_wo;
                    res.status(200).json(output);
            } else {
                logger.debug("Error updating the Vendor WO ");
                var err = new error(response.statusCode, "Error updating the vendor work order", data.resultmessage);
                resArray.push(err);
                output.errors = resArray;
                res.status(response.statusCode).json(output);
            }
        }, function (err) {
            logger.debug("updateVendorWorkOrder -- Error is : " + err);
            var err1 = new error("500", "Internal server error", "Error while updating vendor work order");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },
    getRedisData: async function (userId, vendorId) {
        logger.info("##Vendor Portal## - getRedisData");
        redisController.initializeRedisConnection();
        let redisKey = redisController.generateRedisKey(userId, vendorId);
        try {
            let keys = await redisController.getAllKeysFromCache();
            if (keys.includes(redisKey)) {
                let redisData = await redisController.getDataFromCache(redisKey);
                redisData = redisData.replace(/["\\]/g, '');
                return redisData;
            } else {
                return ""
            }
        } catch (err) {
            console.log(err);
        }
    },
    bulkUpdatePendingAckFromRedis: async function (req, res, next) {
        logger.info("##Vendor Portal## - bulkUpdatePendingAckFromRedis");
        let userId = req.query.userId;
        let vendorId = req.query.vendorId;
        let output = {};
        let resArray = new Array();
        if (_.isEmpty(userId) || userId == 'undefined' || userId == null) {
            var err = new error("400", "Bad Request", "userid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(String(vendorId)) || vendorId == 'undefined' || vendorId == null) {
            var err = new error("400", "Bad Request", "Vendor ID cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let redisData = await this.getRedisData(userId, vendorId);
        return res.status(200).json({ redisData: redisData});
    },
    bulkUpdatePendingAck: async function (req, res, next) {
        logger.info("##Vendor Portal## - bulkUpdatePendingAck");
        let self = this;
        let userId = req.body.data.userid
        let quoteUnIdList = req.body.data.quoteIdList;
        let quoteAction = req.body.data.status
        let vendorId = req.body.data.vendorId
        let output = {};
        let resArray = new Array();
        if (_.isEmpty(userId) || userId == 'undefined' || userId == null) {
            var err = new error("400", "Bad Request", "userid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(String(vendorId)) || vendorId == 'undefined' || vendorId == null) {
            var err = new error("400", "Bad Request", "Vendor ID cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        try {
            let redisData = await this.getRedisData(userId, vendorId);
            if (quoteUnIdList?.split(",").length > 0 && redisData.length > 0) {
                let quoteIds = quoteUnIdList?.split(",");
                let redisQuoteIds = redisData?.split(",");
                for (let i = 0; i < quoteIds.length; i++) {
                    if (!redisQuoteIds.includes(quoteIds[i])) {
                        redisQuoteIds.push(quoteIds[i]);
                    }
                }
                quoteUnIdList = redisQuoteIds.toString()
            }
            let redisKey = redisController.generateRedisKey(userId, vendorId);      
            await redisController.setDataInCache(redisKey, quoteUnIdList);
            let quoteIds = quoteUnIdList?.split(",");
            for (let i = 0; i < quoteIds.length; i++) {
                req.query.quoteId = quoteIds[i];
                req.query.flag = false;
                req.query.userid = userId;
                req.query.status = quoteAction;
                await self.updateQuoteStatus(req, null, null);
                if (i === quoteIds.length - 1) {
                    redisController.deleteKeyFromCache(redisKey);
                }
            }
            logger.info("## VP ## => bulkUpdatePendingAck - update pending acknowdged :");
            return res.status(200).json({ message: `${quoteAction} update is started` });
        } catch (err) {
            console.log(err);
        }
    },

    updateQuoteStatus: function (req, res, next) {
        logger.debug("## VP ## => update WO details by quote unid :");
        let authHeader = config.app.authHeader;
        let output = {};
        let resArray = new Array();
        let userId = req.query.userid
        let quoteUnId = req.query.quoteId;
        let quoteAction = req.query.status && req.query.status.toUpperCase() == 'ACKNOWLEDGED'? 'acknowledge': req.query.status.toUpperCase() == 'DECLINED'?'decline':req.query.status.toLowerCase();
        let quoteBody = req.body.data

        if (_.isEmpty(quoteUnId) || quoteUnId == 'undefined' || quoteUnId == null) {
            var err = new error("400", "Bad Request", "quoteId cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            if(req.query.flag == false) {
                return;
            }
            return res.status(400).json(output);
        }

        if (_.isEmpty(quoteAction) || quoteAction == 'undefined' || quoteAction == null) {
            var err = new error("400", "Bad Request", "quote action cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            if(req.query.flag == false) {
                return;
            }
            return res.status(400).json(output);
        }

        if (_.isEmpty(userId) || userId == 'undefined' || userId == null) {
            var err = new error("400", "Bad Request", "userid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            if(req.query.flag == false) {
                return;
            }
            return res.status(400).json(output);
        }

        if (quoteAction && quoteAction.toUpperCase() == 'DECLINE') {
            if (!quoteBody.vendorstatuscomments || quoteBody.vendorstatuscomments == "") {
                var err = new error("400", "Bad Request", "vendor comments for decline action cannot be null/undefined/empty");
                resArray.push(err);
                output.errors = resArray;
                if(req.query.flag == false) {
                    return;
                }
                return res.status(400).json(output);
            }
        }
        let url = ""
        if(routeToIop == 'Y'){
            url = `${config.iopServiceUrl}/vwrs/quote/${quoteUnId}`;
        }else{
             url = `${config.opsTrackerService.quoteUpdateUrl}`
        }
        var args = {
            data: {"data":quoteBody},
            parameters: {
                quoteaction: `rfqvendor${quoteAction}`,
                quoteunid: quoteUnId,
                callingSystem: 'VP'
            },
            headers: {
                "Accept": "application/json",
                "Authorization": authHeader,
                "Content-Type": "application/json",
                "IOPUSERID": userId
            }
        };

        restClient.put(url, args, function (data, response) {
            logger.debug("## VP ## => Updating Quote info response :", data);
            if (data && data.fields) {
                let woInfo = data && data.fields ? data.fields : {}
                if(req.query.flag ==  false) {
                    return;
                }
                return res.status(200).json({ woInfo });
            } else {
                let err = new error(response.statusCode, 'Error updating Quote info', data.resultmessage);
                resArray.push(err);
                output.errors = resArray;
                if(req.query.flag == false) {
                    return;
                }
                return res.status(response.statusCode).json({ output });
            }
        }, function (err) {
            logger.debug("## VP ## => Something went wrong while updating WO quote data ");
            let err1 = new error("500", "Internal server error", "Internal server error occured while updating the WO quote data");
            resArray.push(err1);
            output.errors = resArray;
            if(req.query.flag == false) {
                return;
            }
            return res.status(500).json({ output });
        });
    },

    getRMADetailsForVendorId: function(req, res, next){
        logger.info("##Vendor Portal## - Getting RMADetailsForVendorId");
        let vendorId = req.params.vendorId
        let resArray = []
        let output = {}
        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == 'null') {
            let err = new error("400", "Bad Request", "Required field vendorId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            logger.error(`## VP ## => Error occured in Get RMA Details. Error: Required field vendorId cannot be null/undefined`)
            return res.status(400).json(output);
        }
      
        let url = `${config.iopServiceUrl}/dashboard/rma/${vendorId}/vendor/dashboard`;
    
        var args = {
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
            }
        }
        new Promise((resolve, reject) => {
            restClient.get(url, args, function (data, response) {
                if (data && data.errors && data.errors.length>0) {
    
                    logger.error(`## VP ## => Error occured in  Get RMA Details. Error: ${data.errors[0]}`)
                    let err = new error(data, "Error occured in Get RMA Details");
                    resArray.push(err);
                    output.errors = data["errors"];
                    reject(res.status(data.errors[0].status).json(output));
                }
                else {
                    logger.info(`## VP ## => Successfully received data in Get RMA Details`)
                    resolve(res.status(200).json(data))
                }
            })
            }).catch((err) => {
                logger.error(`## VP ## => Error occured in Get RMA Details. Error: ${err}`)
                let errr = new error("500", "Internal server error", "Internal server Error  occured while Getting  RMA Details");
                resArray.push(errr);
                output.errors = resArray;
                return res.status(500).json(output);
            })
    
    
        },

    getRMAInformation: function (req, res, next) {
        logger.info("##Vendor Portal## - getRMAInformation");
        let { vwrs_id, rma_id } = req.query
        let resArray = []
        let output = {}
        if (!rma_id && (_.isEmpty(vwrs_id) || vwrs_id == 'undefined' || vwrs_id == 'null')) {
            let err = new error("400", "Bad Request", "Required field VWRS ID cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            logger.error(`## VP ## => Error occured in getRMAInformation. Error: Required field VWRS ID cannot be null/undefined`)
            return res.status(400).json(output);
        }
        if (!vwrs_id && (_.isEmpty(rma_id) || rma_id == 'undefined' || rma_id == 'null')) {
            let err = new error("400", "Bad Request", "Required field rma ID cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            logger.error(`## VP ## => Error occured in getRMAInformation. Error: Required field RMA ID cannot be null/undefined`)
            return res.status(400).json(output);
        }
        let url = `${config.iopServiceUrl}/dashboard/rma/getRmaDetails`;

        let args = {
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
            },
            parameters:{}
        }
        if(rma_id !== 'null'){
            args.parameters.rma_id = rma_id
        }
        if(vwrs_id !== 'null'){
            args.parameters.vwrs_id = vwrs_id
        }
        logger.info("RMA URL" + url)
        new Promise((resolve, reject) => {
            restClient.get(url, args, function (data, response) {
                if (data?.errors?.length > 0) {
                    logger.error(`## VP ## => Error occured in getRMAInformation. Error: ${data.errors[0]}`)
                    let err = new error(data, "Error occured ingetRMAInformation");
                    resArray.push(err);
                    output.errors = data["errors"];
                    reject(res.status(data.errors[0].status).json(output));
                }
                else {
                    logger.info(`## VP ## => Successfully received data in getRMAInformation`)
                    resolve(res.status(200).json(data))
                }
            })
        }).catch((err) => {
            logger.error(`## VP ## => Error occured in getRMAInformation. Error: ${err}`)
            let errr = new error("500", "Internal server error", "Internal server Error  occured while Getting  RMA Details");
            resArray.push(errr);
            output.errors = resArray;
            return res.status(500).json(output);
        })
    },
    
    getWorkOrderDefaults: function (req, res, next) {
        logger.info(`## VP ## => Get workOrder defaults`)
        let siteUnid = req.query.siteUnid
        let userId = req.query.userId
        let authHeader = config.app.authHeader;
        let resArray = []
        let output = {}
        if (_.isEmpty(siteUnid) || siteUnid.toLowerCase() == 'undefined' || siteUnid.toLowerCase() == 'null') {
            let err = new error("400", "Bad Request", "Required field SiteUnid cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            logger.error(`## VP ## => Error occured in Get workOrder defaults. Error: Required field SiteUnid cannot be null/undefined`)
            return res.status(400).json(output);
        }
        if (_.isEmpty(userId) || userId.toLowerCase() == 'undefined' || userId.toLowerCase() == 'null') {
            let err = new error("400", "Bad Request", "Required field UserId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            logger.error(`## VP ## => Error occured in Get workOrder defaults. Error: Required field UserId cannot be null/undefined`)
            return res.status(400).json(output);
        }
        let url = "";
        if(routeToIop == "Y"){
            url =`${config.iopServiceUrl}/vwrs/site/${siteUnid}/prepops?site_key=${siteUnid}&site_type=SITE`
        }else{
            url = `${config.opsTrackerService.workOrderDefaults}?site_type=SITE&site_key=${siteUnid}`
        }
        var args = {};
        // if(routeToIop != "Y"){
            args = {
                headers: {
                    "Accept": "application/json",
                    "Authorization": authHeader,
                    "Content-Type": "application/json",
                    "IOPUSERID": userId
                }
            }
        // }
        new Promise((resolve, reject) => {
            restClient.get(url, args, function (data, response) {
                if (data && data.errors) {
                    logger.error(`## VP ## => Error occured in Get workOrder defaults. Error: ${data.errors}`)
                    let err = new error(data.resultcode, data.resultmessage, "Error while getting distance value in workOrderDefaults");
                    resArray.push(err);
                    output.errors = data["errors"];
                    reject(res.status(data.resultcode).json(output));
                }
                else {
                    logger.info(`## VP ## => Successfully received data in Get workOrder defaults`)
                    resolve(res.status(200).json({ createWODistanceDetails: data.fields }))
                }
            })
            }).catch((err) => {
                logger.error(`## VP ## => Error occured in Get workOrder defaults. Error: ${err}`)
                let errr = new error("500", "Internal server error", "Internal server Error while getting distance value in workOrderDefaults");
                resArray.push(errr);
                output.errors = resArray;
                return res.status(500).json(output);
            })


    }
}
