var queryFactory = require( '../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb = require('oracledb');
let createInspectionPDF = require('../util/pdfMake')
var formFileUploadUtil = require( '../util/formFileUploadUtil');

module.exports = {

    getQuestionairesList: function (req, res, next) {
        logger.info("## IOP ## => getting Questionaires List :");
		let vendorId = req.query.vendorId || null;
		let output = {};
		let resArray = new Array();

		if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == null) {
            var err = new error("400", "Bad Request", "inspection vendorId cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            var url = config.iopServiceUrl+'/iop_avian_service/vendor-portal/'+vendorId;
            var args = {
                parameters: {},
                headers: {
                    "Accept":"application/json",
                    "Content-Type": "application/json"
                }
            };
            restClient.get(url, args, function (data, response) {
                logger.info("## IOP ## => getting Questionnaires for vendorId :" + vendorId, url);
                if (data && data.length>0) {
                    logger.info("## IOP ## => sucessfully retrived Questionnaires for vendorId :" + vendorId);
                    return res.status(200).json({ data: data });
                } else {
                    logger.info("## IOP ## => Error while getting Questionaires data ");
                    let err = new error('500', 'Internal Server Error', "Server Error while getting Questionaires data");
                    resArray.push({err, data});
                    output.errors = resArray;
                    res.status(500).json(output);
                }
            }, function (err) {
                logger.info("## IOP ## => Something went wrong while getting Questionairesr data ");
                let err1 = new error("500", "Internal server error", "Internal server Error while getting Questionaires data");
                resArray.push(err1);
                output.errors = resArray;
                res.status(500).json(output);
            });
        }
    },
    getQuestionaireDetails: function (req, res, next) {
        logger.info("## IOP ## => getting Questionaire Details :");

		let unid = req.query.unid || null;

		let output = {};
		let resArray = new Array();

		if (_.isEmpty(unid) || unid == 'undefined' || unid == null) {
            var err = new error("400", "Bad Request", "UNID cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            var url = config.iopServiceUrl+`/iop_avian_service/bna/${unid}`;
            var args = {
                parameters: {},
                headers: {
                    "Accept":"application/json",
                    "Content-Type": "application/json"
                }
            };
            restClient.get(url, args, function (data, response) {
                logger.info("## IOP ## => getting Questionnaire details :" );
                if (data && data.site_unid ) {
                    logger.info("## IOP ## => sucessfully retrived Questionnaire details :");
                    return res.status(200).json({ data: data });
                } else {
                    logger.info("## IOP ## => Error while getting Questionaires data ");
                    let err = new error('500', 'Internal Server Error', "Server Error while getting Questionaires data");
                    resArray.push({...err, data});
                    output.errors = resArray;
                    res.status(500).json(output);
                }
            }, function (err) {
                logger.info("## IOP ## => Something went wrong while getting Questionairesr data ");
                let err1 = new error("500", "Internal server error", "Internal server Error while getting Questionaires data");
                resArray.push(err1);
                output.errors = resArray;
                res.status(500).json(output);
            });
        }
    },
    updateQuestionnaireAttachments: function (req, res, next) {
        logger.info("## IOP ## => updating Questionaire Details and attachments:");
		let authHeader = config.app.authHeader;

		let site_unid = req.query.siteUnid || null;
        let bodyInfo = req.body || null;
		let output = {};
		let resArray = new Array();

		if (_.isEmpty(site_unid) || site_unid == 'undefined' || site_unid == null) {
            var err = new error("400", "Bad Request", "siteunid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(bodyInfo) || bodyInfo == 'undefined' || bodyInfo == null) {
            var err = new error("400", "Bad Request", "bodyInfo cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            var url = config.iopServiceUrl+`/iop_avian_service/createBiologistRequest?action=SUBMIT&isVendor=true`;
            var args = {
                data: bodyInfo,
                parameters: {},
                headers: {
                    "Authorization": authHeader,
                    "Accept":"application/json",
                    "Content-Type": "application/json"
                }
            };
            restClient.post(url, args, function (data, response) {
                logger.info("## IOP ## => updating Questionnaire details initiated :" );
                if (data && data.message ) {
                    logger.info("## IOP ## => sucessfully updated Questionnaire details :");
                    return res.status(200).json({ data: data });
                } else {
                    logger.info("## IOP ## => Error while updating Questionaires data ");
                    let err = new error('500', 'Internal Server Error', "Server Error while updating Questionaires data");
                    resArray.push({...err,data});
                    output.errors = resArray;
                    res.status(500).json(output);
                }
            }, function (err) {
                logger.info("## IOP ## => Something went wrong while updating Questionairesr data ");
                let err1 = new error("500", "Internal server error", "Internal server Error while updating Questionaires data");
                resArray.push(err1);
                output.errors = resArray;
                res.status(500).json(output);
            });
        }
    },
    getAttachmentContent: function (req, res, next) {
        logger.info("## IOP ## => getting Attachment Details :");

		let unid = req.query.unid || null;
		let output = {};
		let resArray = new Array();
		if (_.isEmpty(unid) || unid == 'undefined' || unid == null) {
            var err = new error("400", "Bad Request", "UNID cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            var url = config.iopServiceUrl+`/iop_avian_service/attachment/${unid}`;
            var args = {
                parameters: {},
                headers: {
                    "Accept":"application/json",
                    "Content-Type": "application/json"
                }
            };
            restClient.get(url, args, function (data, response) {
                logger.info("## IOP ## => getting Attachment details :" );
                if (data) {
                    logger.info("## IOP ## => sucessfully retrived attahment details :");
                    return res.status(200).json({ data: data });
                } else {
                    logger.info("## IOP ## => Error while getting Attachments data ");
                    let err = new error('500', 'Internal Server Error', "Server Error while getting Attachments data");
                    resArray.push({...err, data});
                    output.errors = resArray;
                    res.status(500).json(output);
                }
            }, function (err) {
                logger.info("## IOP ## => Something went wrong while getting Questionairesr data ");
                let err1 = new error("500", "Internal server error", "Internal server Error while getting Questionaires data");
                resArray.push(err1);
                output.errors = resArray;
                res.status(500).json(output);
            });
        }
    },
    updateQuestionnaire: function (req, res, next) {
        logger.info("## IOP ## => updating Questionaire Details :");
		let authHeader = config.app.authHeader;

		let site_unid = req.query.siteUnid || null;
        let bodyInfo = req.body || null;
		let output = {};
		let resArray = new Array();

		if (_.isEmpty(site_unid) || site_unid == 'undefined' || site_unid == null) {
            var err = new error("400", "Bad Request", "siteunid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(bodyInfo) || bodyInfo == 'undefined' || bodyInfo == null) {
            var err = new error("400", "Bad Request", "bodyInfo cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            var url = config.iopServiceUrl+`/iop_avian_service/vendor-portal/bna/${site_unid}`;
            var args = {
                data: bodyInfo,
                parameters: {},
                headers: {
                    "Authorization": authHeader,
                    "Accept":"application/json",
                    "Content-Type": "application/json"
                }
            };
            restClient.put(url, args, function (data, response) {
                logger.info("## IOP ## => updating Questionnaire details initiated :" );
                if (data && data.message ) {
                    logger.info("## IOP ## => sucessfully updated Questionnaire details :");
                    return res.status(200).json({ data: data });
                } else {
                    logger.info("## IOP ## => Error while updating Questionaires data ");
                    let err = new error('500', 'Internal Server Error', "Server Error while updating Questionaires data");
                    resArray.push({...err,data});
                    output.errors = resArray;
                    res.status(500).json(output);
                }
            }, function (err) {
                logger.info("## IOP ## => Something went wrong while updating Questionairesr data ");
                let err1 = new error("500", "Internal server error", "Internal server Error while updating Questionaires data");
                resArray.push(err1);
                output.errors = resArray;
                res.status(500).json(output);
            });
        }
    },

    validatePONum : function(req, res, next){
        logger.info("## PeopleSoft ## => getting PONUM Details :");
		let poId = req.query.poId || null;
        let submarket = req.query.submarket || null;
        let psLocId = req.query.psLocId || null;

        let isInvalidParams = false;

		let output = {};
		let responseArr = new Array();

		if (_.isEmpty(poId) || poId == 'undefined' || poId == null) {
            isInvalidParams= true
        }
        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == null) {
            isInvalidParams=true
        }
        if (_.isEmpty(psLocId) || psLocId == 'undefined' || psLocId == null) {
            isInvalidParams=true
        }
        if(isInvalidParams){
            logger.info("## NestEvaluation ## => Invalid inputs ");
            let err1 = new error("400", "Internal server error", "Please pass valid po#/submarket/psLocId info");
            responseArr.push(err1);
            output.errors = responseArr;
            res.status(500).json(output);
        } else {
            async.series([(callback) => {
                logger.info("Getting all po_bus of submarket");
                let query = queryFactory.fetchQuery('getPOBUInfo') || '';
                let params = { submarket : submarket.toUpperCase() };

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" No po bussiness unit info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned poBu values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        if (result.length > 0) {
                            output['po_bu'] = result[0].PO_BU.split(',').map(i => i.trim());
                            logger.debug("Getting all PO_BU Values:" + result[0].PO_BU );
                            callback();
                        } else {
                            let err = new error('500', 'Internal Server Error', "Server has returned zero po_bu values");
                            responseArr.push(err);
                            output.errors = responseArr;
                            callback(err);
                        }
                    }
                });
            },
            (callback) => {
                let poNumList = [poId];
                query = queryFactory.fetchQuery('getPSPollDataFromPSTable');
                for (let i = 0; i < output['po_bu'].length; i++)
                    query += (i > 0) ? ", :" + i : ":" + i;
                query += ')'
                query += ` and a.po_id in (`;
                params = [...output['po_bu'], ...poNumList];
                for (let i = output['po_bu'].length; i < poNumList.length+output['po_bu'].length; i++)
                    query += (i > output['po_bu'].length) ? ", :" + i : ":" + i;
                query += ") and a.location="+psLocId*1;
                let self = this;

                oracledb.getConnection(
                    {
                        user: config.odbPSConfig.user,
                        password: config.odbPSConfig.password,
                        connectString: config.odbPSConfig.host + ':' + config.odbPSConfig.port + '/' + config.odbPSConfig.serviceName
                    },
                    function (errCon, connection) {
                        if (errCon) {
                            errCon = new error("500", "Internal Server Error", "Error retriving PMListItems of PO# ,  DB Connection error");
                            logger.debug("Error in getting PMListitems of PO#: " + errCon);
                            responseArr.push(errCon);
                            output.errors = responseArr;
                            callback(errCon);
                        }
                        logger.info(query, params)
                        connection.execute(query, params, { autoCommit: true, outFormat: oracledb.OBJECT, maxRows: 500*(params.length) }, function (err, result) {
                            if (err) {
                                err = new error("500", "Internal Server Error", "Error getting PMListItems of PO#");
                                logger.debug("Error in getting PMListItems of PO#: " + err);
                                connection.release(
                                    function (err) {
                                        if (err) {
                                            logger.error(err.message);
                                            responseArr.push(err);
                                            output.errors = responseArr;
                                            callback(err);
                                        }
                                    });
                                responseArr.push(err);
                                output.errors = responseArr;
                                callback(err);
                            }
                            if (result && result.rows) {
                                output['po_info'] = result.rows;
                            }

                            connection.release(function (err) {
                                output = {};
                                logger.info("PS connection released")
                                if (err) {
                                    err = new error("400", "Internal server error", "Error releasing connection to PO#");
                                    logger.info("Error releasing connection to PO#: ");
                                    responseArr.push(err);
                                    output.errors = responseArr;
                                    callback(err)
                                }
                            });

                            if (result.rows.length == 0 || result.rows[0]['Location']*1!=psLocId*1) {
                                output = {};
                                err = new error("400", "Invalid PO#", result.rows.length == 0 ? "No data found for PO#" : "No matching PSlocId found");
                                logger.info("No data found for PO#: ");
                                responseArr.push(err);
                                output.errors = responseArr;
                                callback(err)
                            } else {
                                callback();
                            }
                        });
                    });
            }], (err, result) => {
                if (err) {
                    return res.status(500).json(output);
                } else {
                    res.status(200).json(output)
                }
            });
        }
    }
}