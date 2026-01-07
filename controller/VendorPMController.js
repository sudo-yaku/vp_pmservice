var queryFactory = require('../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb = require('oracledb');
var createPMList = require('../model/PmList')
var XlsxPopulate = require('xlsx-populate');
var fs = require('file-system');
const uuid = require('node-uuid');
const CommonController = require('./CommonController');
const { utc } = require('moment');
const tower = require('./TowerInspection');
var hvacUnitAttributes = require('../model/HvacModel')
var cronController = require('../controller/cron')


let pmListNamesArray = [];


module.exports = {
    get5gProjects: function (req, res, next) {
        let projectId = req.params.projectid ? req.params.projectid : null
        let output = {}
        console.log(typeof (projectId))
        let resArray = new Array();
        if (_.isEmpty(projectId.trim()) || projectId == 'undefined' || projectId == null) {
            var err = new error("400", "Bad Request", "inspection requestid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let url = config.iopProjectServiceUrl + `/siteintegration/5gr/atollInfo/${projectId}`;
        var args = {
            parameters: { projectid: projectId },
        };
        restClient.get(url, args, function (data, response) {
            logger.info("## PROJECTS ## => 5G projects Retrived :");
            if (data) {
                output['5g'] = data
                return res.status(200).json(output['5g']);
            } else {
                logger.info("## 5G ## => Error while getting 5g project data ");
                let err = new error('500', 'Internal Server Error', "Server Error while getting 5g project data");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }, function (err) {
            logger.info("## 5G ## => Something went wrong while getting 5g project data ");
            let err1 = new error("500", "Internal server error", "Internal server Error while getting 5g project data");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },
    site5gProject: function (req, res, next) {
        let proj5ginfo = req.body
        let output = {};
        let resArray = new Array();
        async.series([
            (callback) => {
                let url = config.iopProjectServiceUrl + `/siteintegration/5gr/atollInfo`;
                let atoll_body = { atoll_info: [] }

                for (let i = 0; i < proj5ginfo.atoll_info.length; i++) {
                    let obj = {
                        "SI_ATOLL_INFO_5GR_ID": proj5ginfo.atoll_info[i].SI_ATOLL_INFO_5GR_ID,
                        "PROJECT_NUMBER": proj5ginfo.atoll_info[i].PROJECT_NUMBER,
                        "UNITSERIALNUMBER": proj5ginfo.atoll_info[i].UNITSERIALNUMBER,
                        "SERVINGDONORSERIALNO": proj5ginfo.atoll_info[i].SERVINGDONORSERIALNO
                    }
                    atoll_body.atoll_info.push(obj)
                }


                let args = {
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json",
                    },
                    data: atoll_body
                };
                console.log(args)
                restClient.post(url, args, function (data, response) {
                    logger.info("## 5G ## => Data details :");
                    console.log('data', data)
                    if (data && data.mesage) {
                        output = data
                        // return res.status(200).json(data)
                        callback();
                    }
                    else {
                        logger.info(`## Test ## => Error while posting the data`);
                        let err = new error('500', 'Internal Server Error', `Error while posting the data `);
                        resArray.push(err);
                        output.errors = resArray;
                        return res.status(500).json(output);

                    }
                }, function (err) {
                    logger.info("## VP ## => Something went wrong while requesting the data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while requesting the data");
                    resArray.push(err1);
                    output.errors = resArray
                    return res.status(500).json(output);
                })
            },
            (callback) => {
                logger.info("## insertion##=>Inserting the data into db")
                let query = queryFactory.fetchQuery('upsertSerialDetails');

                for (let i = 0; i < proj5ginfo.atoll_info.length; i++) {


                    let params = {
                        SI_ATOLL_INFO_5GR_ID: proj5ginfo.atoll_info[i].SI_ATOLL_INFO_5GR_ID,
                        PROJECT_NUMBER: proj5ginfo.atoll_info[i].PROJECT_NUMBER,
                        UNITSERIALNUMBER: proj5ginfo.atoll_info[i].UNITSERIALNUMBER,
                        SERVINGDONORSERIALNO: proj5ginfo.atoll_info[i].SERVINGDONORSERIALNO,
                        DONORGNODEBID: proj5ginfo.atoll_info[i].DONORGNODEBID,
                        UNITTYPE: proj5ginfo.atoll_info[i].UNITTYPE,
                        DONORBANDINFO: proj5ginfo.atoll_info[i].DONORBANDINFO ? proj5ginfo.atoll_info[i].DONORBANDINFO : '',
                        DONORBANDCLASS: proj5ginfo.atoll_info[i].DONORBANDCLASS ? proj5ginfo.atoll_info[i].DONORBANDCLASS : '',
                        DONORGNBDUID: proj5ginfo.atoll_info[i].DONORGNBDUID ? proj5ginfo.atoll_info[i].DONORGNBDUID : '',
                        DONORGNBDUNUMBER: proj5ginfo.atoll_info[i].DONORGNBDUNUMBER ? proj5ginfo.atoll_info[i].DONORGNBDUNUMBER : '',
                        REPEATERMANUFACTURER: proj5ginfo.atoll_info[i].REPEATERMANUFACTURER ? proj5ginfo.atoll_info[i].REPEATERMANUFACTURER : '',
                        REPEATERMODEL: proj5ginfo.atoll_info[i].REPEATERMODEL ? proj5ginfo.atoll_info[i].REPEATERMODEL : ''
                    }
                    oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error while saving the 5g serial data ");
                            logger.error("Error while saving the 5g serial data: " + err);
                            callback();
                        }
                        else {
                            logger.info("Inserting the 5g serial request data");
                            logger.info('data inserted', `${result}, ${outBinds}, ${rowsAffected}`);
                            if (i === proj5ginfo.atoll_info.length - 1) { callback(); }

                        }
                    }, { autoCommit: true, rollbackNeeded: true });
                }
            }

        ], (err, result) => {
            if (err) {
                output.errors = resArray;
                return res.status(500).json(output.errors);
            } else {
                return res.status(200).json(output);
            }
        })
    },
    downloadHealthCheck: function (req, res, next) {
        logger.info("## HealthCheck## => getting attachment buffer data :");
        let authHeader = config.app.authHeader;
        let request_id = req.params.requestid;
        let output = {};
        let resArray = new Array();
        if (_.isEmpty(request_id) || request_id == 'undefined' || request_id == null) {
            var err = new error("400", "Bad Request", "inspection requestid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let url = config.iopServiceUrl + `/site/enodeb/healthcheck/request/+${request_id}/download`;
        var args = {
            parameters: { requestid: request_id },
            headers: {
                "Authorization": authHeader
            }
        };
        restClient.get(url, args, function (data, response) {
            logger.info("## HealthCheck ## => Attachment buffer Retrived :");
            if (data) {
                let buff = new Buffer(data);
                let base64data = buff.toString('base64');
                return res.status(200).json({ data: base64data });
            } else {
                logger.info("## HealthCheck ## => Error while getting attachemnt buffer data ");
                let err = new error('500', 'Internal Server Error', "Server Error while getting attachemnt buffer data");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }, function (err) {
            logger.info("## HealthCheck ## => Something went wrong while getting attachemnt bufferr data ");
            let err1 = new error("500", "Internal server error", "Internal server Error while getting attachemnt buffer data");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },
    healthCheckOfEnode: function (req, res, next) {

        let site_id = req.params.siteid;
        var url = config.iopServiceUrl + `/site/${site_id}/enodeb/healthcheck`;
        let { enodeb_ids, req_type, email_ids, is_targeted, targeted_option, command_list, command_list_5g, created_by, workorderid, site_name, phone_no, work_request_type, user_id, user_name, vendor_company, vendor_id, created_by_name, sector_lock_unlock_req_id, comments, replace_antenna_work } = req.body;
        let output = {};
        let resArray = new Array();
        let params = { enodeb_ids, req_type, email_ids, command_list, created_by, workorderid, site_name, work_request_type }

        let healthdata = {};
        let REQUEST_ID = []
        
        let date = new Date();
        let s_date;
        let start_date;


        if (_.isEmpty(site_id) || site_id == 'undefined' || site_id == null) {
            var err = new error("400", "Bad Request", "inspection siteid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (resArray.length > 0) {
            return res.status(400).json(output);
        }

        var hck_body =

        {
            "enodeb_healthcheck": {
                "enodeb_ids": enodeb_ids,
                "req_type": req_type,
                "osw_request_id": sector_lock_unlock_req_id ? sector_lock_unlock_req_id : null,
                "is_targeted": is_targeted,      
                "targeted_option": targeted_option, 
                "email_ids": process.env.NODE_ENV !== "production" ? [config.devDistro.emails] : email_ids,
                "precheck_start_time": "",
                "postcheck_start_time": "",
                "include_pre_check_time": "no",
                "include_post_check_time": "no",
                "timezone": "Central",
                "command_list": command_list,
                "command_list_5g": command_list_5g,
                "attachments": [],
                "vendor": '',
                "source":"VP",  
                "sitename": site_name,
                "phone_no": phone_no,
                "created_by": created_by_name,
                "notes": comments
            }
        };
        async.series([
            (callback) => {
                var args = {
                    data: hck_body,
                    json: true,
                    headers: {
                        'Content-Type': "application/json"
                    }
                }


                restClient.post(url, args, function (data, response) {
                    logger.info("## healthcheck ## => Data details :");
                    
                    if (data && data['requestIds']) {
                        output['health_check'] = data;
                        REQUEST_ID = data.requestIds;
                        callback();
                    }
                    else {
                        logger.info(`## Test ## => Error while posting the data`);
                        let err = new error('500', 'Internal Server Error', `Error while posting the data `);
                        resArray.push(err);
                        output.errors = resArray;
                        if (data && data['errors'])
                            return res.status(500).json(data);
                        else
                            return res.status(500).json(output);
                    }
                }, function (err) {
                    logger.info("## VP ## => Something went wrong while requesting the data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while requesting the data");
                    resArray.push(err1);
                    output.errors = resArray
                })
            }, (callback) => {
                let query = queryFactory.fetchQuery('getStartDate');
                params = {
                    ATTRIBUTE_NAME: 'HEALTHCHECK_INTERVAL'
                }
                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting the health check data from VP_DB ");
                        logger.error("Error getting the health check request start date: " + err);
                        callback(err);
                    }
                    else {
                        logger.info("getting the health check request start data");

                        if (result.length > 0 && result[0]['ATTRIBUTE_VALUE']) {

                            s_date = date - (1000 * 60 * 60 * 24 * result[0]['ATTRIBUTE_VALUE']);
                            s_date = new Date(s_date);
                            start_date = s_date.getFullYear() + '-' + `${s_date.getMonth() + 1}` + '-' + s_date.getDate()
                            callback();
                        }
                        else {
                            s_date = date - (1000 * 60 * 60 * 24 * 2);
                            s_date = new Date(s_date);
                            start_date = s_date.getFullYear() + '-' + `${s_date.getMonth() + 1}` + '-' + s_date.getDate()
                            callback();
                        }

                    }
                });

            },


            (callback) => {
                logger.info("##getting health check details");
                let end_date = date.getFullYear() + '-' + `${date.getMonth() + 1}` + '-' + `${date.getDate()}`;
                let site_id = req.params.siteid;
                var geturl = config.iopServiceUrl + `/site/${site_id}/enodeb/healthcheck/?start_date=${start_date}&end_date=${end_date}`;
                var args = {
                    params: {
                        "siteid": site_id,
                        "startdate": start_date,
                        "enddate": end_date
                    }
                }


                restClient.get(geturl, args, function (data, response) {
                    logger.info("## sites ## =>sites data Retrieved :");

                    if (data.enodeb_healthcheck) {
                        healthdata = data;
                        healthdata['HLTH_REQUEST_ID'] = REQUEST_ID;
                        callback();
                    } else {
                        logger.info("## sites ## => Error while getting sites data in a particular date range ");
                        let err = new error('500', 'Internal Server Error', "Server Error while getting sites data in a particular date range");
                        resArray.push(err);
                        output.errors = resArray;
                        return res.status(500).json(output);
                    }
                }, function (err) {
                    logger.info("## sites ## => Something went wrong while getting sites datain a particular date range ");
                    let err1 = new error("500", "Internal server error", "Internal server Error while getting sites data in a particular date range");
                    resArray.push(err1);
                    output.errors = resArray;
                    return res.status(500).json(output);
                });
            },
            (callback) => {
                logger.info("## insertion##=>Inserting the data into db")
                let length = 0;
               
                REQUEST_ID.forEach(i =>{
                let query = queryFactory.fetchQuery('insertHealthcheck');
                let params = {
                    HLTH_REQUEST_TYPE: req_type,
                    WORK_REQUEST_ID: workorderid,
                    SITE_UNID: site_id,
                    SITE_NAME: site_name,
                    WORK_REQUEST_TYPE: work_request_type,
                    HLTH_REQUEST_ID: i,
                    HLTH_REQUEST_STATUS: 'New',
                    TARGETED_OPTION : targeted_option.toString(),
                    HLTH_REQUEST_EMAIL: process.env.NODE_ENV !== "production" ? config.devDistro.emails : email_ids[0],
                    HLTH_COMMAND_LIST: command_list,
                    USER_ID: user_id,
                    USER_NAME: user_name,
                    VENDOR_ID: vendor_id,
                    VENDOR_COMPANY: vendor_company,
                    CREATED_BY: created_by,
                    CREATED_BY_NAME: created_by_name,
                    LAST_UPDATED_BY: created_by_name,
                    HLTH_REQUEST_NODEIDS: healthdata.enodeb_healthcheck?.find(r => r.request_id == i).enodeb_ids.toString(),
                    SECTOR_LOCK_UNLOCK_REQ_ID : sector_lock_unlock_req_id ? sector_lock_unlock_req_id : null,
                    COMMENTS: comments?comments:null
                }


                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                    length += 1 ;
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error creating the health check ");
                        logger.error("Error creating the health check request: " + err);
                        if(length == REQUEST_ID.length){ callback(err);}
                    }
                    else {
                        logger.info("Inserting the health check request data");
                        output['insertHealthcheck'] = { result, outBinds, rowsAffected };
                        if(length == REQUEST_ID.length){ callback(); }
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            })
            },
            (callback) => {
                logger.info("## insertion##=>Inserting the data into db")
                let length = 0;
                let query = queryFactory.fetchQuery('updateReplaceAntenna');
                let params = {
                    REPLACE_ANTENNA_WORK: replace_antenna_work ? replace_antenna_work : null,
                    lockReqId: sector_lock_unlock_req_id ? sector_lock_unlock_req_id : null,
                }
                if (sector_lock_unlock_req_id == null) {
                    callback();
                } else {
                    oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error updating antenna status ");
                            logger.error("Error updating antenna status: " + err);
                            callback(err);
                        }
                        else {
                            logger.info("Updating antenna status");
                            healthdata['replace_antenna_work'] = replace_antenna_work ? replace_antenna_work : '';
                            callback();
                        }
                    }, { autoCommit: true, rollbackNeeded: true });
                }
            }
        ], (err, result) => {
            if (err) {
                output.errors = resArray;
                return res.status(500).json(output);
            } else {
                return res.status(200).json(healthdata);
            }
        }
        )

    },
    siteRangeDetails: function (req, res, next) {
        logger.info("## healthcheck ## => Health check for vendor sites :");
        let output = {};
        let resArray = new Array();
        let date = new Date();
        let end_date = date.getFullYear() + '-' + `${date.getMonth() + 1}` + '-' + `${date.getDate()}`;
        let s_date;
        let start_date;
        let site_id = req.params.siteid;
        let hlt_chk = []
        let db = []
        let healthcheckdata = {};


        async.series([
            (callback) => {
                let query = queryFactory.fetchQuery('getStartDate');
                params = {
                    ATTRIBUTE_NAME: 'HEALTHCHECK_INTERVAL'
                }
                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                    console.log(query);
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting the health check data from VP_DB ");
                        logger.error("Error getting the health check request start date: " + err);
                        callback(err);
                    }
                    else {
                        logger.info("getting the health check request start data");

                        if (result.length > 0 && result[0]['ATTRIBUTE_VALUE']) {

                            s_date = date - (1000 * 60 * 60 * 24 * result[0]['ATTRIBUTE_VALUE']);
                            s_date = new Date(s_date);
                            start_date = s_date.getFullYear() + '-' + `${s_date.getMonth() + 1}` + '-' + s_date.getDate();
                            callback();
                        }
                        else {

                            s_date = date - (1000 * 60 * 60 * 24 * 2);
                            s_date = new Date(s_date);
                            start_date = s_date.getFullYear() + '-' + `${s_date.getMonth() + 1}` + '-' + s_date.getDate()
                            callback();
                        }

                    }
                });

            },
            (callback) => {
                var url = config.iopServiceUrl + `/site/${site_id}/enodeb/healthcheck/?start_date=${start_date}&end_date=${end_date}`;

                var args = {
                    params: {
                        "siteid": site_id,
                        "startdate": start_date,
                        "enddate": end_date
                    }
                }
                restClient.get(url, args, function (data, response) {
                    logger.info("## sites ## =>sites data Retrieved :");

                    if (data && data['enodeb_healthcheck']?.length > 0) {
                        healthcheckdata['enodeb_healthcheck'] = data['enodeb_healthcheck'].sort((a, b) => new Date(b.created_on) - new Date(a.created_on));
                        for (let i = 0; i < data['enodeb_healthcheck'].length; i++) {
                            hlt_chk.push({
                                'req_id': data.enodeb_healthcheck[i]['request_id'],
                                'status': data.enodeb_healthcheck[i]['status']
                            })
                        }

                        callback();

                    } else {
                        logger.info("## sites ## => No Health check sites data available for a particular date range ");
                        return res.status(200).json(data);
                    }
                }, function (err) {
                    logger.info("## sites ## => Something went wrong while getting sites datain a particular date range ");
                    let err1 = new error("500", "Internal server error", "Internal server Error while getting sites data in a particular date range");
                    resArray.push(err1);
                    output.errors = resArray;
                    return res.status(500).json(output);
                });
            },
            (callback) => {
                cronController.getHealthCheckPoll(req, null, null)
                setTimeout(() => callback(), 1000);
            },
            (callback) => {
                params = {
                    SITE_UNID: site_id

                }
                let query = queryFactory.fetchQuery('getHealthCheckDetaails');
                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting the health check data from VP_DB ");
                        logger.error("Error getting the health check request: " + err);
                        callback(err);
                    }
                    else {
                        logger.info("getting the health check request data");
                        output['getHealthcheck'] = { result, outBinds, rowsAffected };
                        if (result.length > 0) {
                        // for (let i = 0; i < result.length; i++) {
                            //     db.push({ 'req_id': result[i]['HLTH_REQUEST_ID'], 'status': result[i]['HLTH_REQUEST_STATUS'] })
                            // }
                            healthcheckdata['enodeb_healthcheck'] =  healthcheckdata['enodeb_healthcheck'].map(i => ({
                                ...i,
                                hc_result: result.find(h => h.HLTH_REQUEST_ID == i.request_id) && result.find(h => h.HLTH_REQUEST_ID == i.request_id).POST_HC_RESULT ? result.find(h => h.HLTH_REQUEST_ID == i.request_id).POST_HC_RESULT : null,
                                osw_request_id: result.find(h => h.HLTH_REQUEST_ID == i.request_id) && result.find(h => h.HLTH_REQUEST_ID == i.request_id).SECTOR_LOCK_UNLOCK_REQ_ID ? result.find(h => h.HLTH_REQUEST_ID == i.request_id).SECTOR_LOCK_UNLOCK_REQ_ID : i.osw_request_id,
                            }))                 

                            callback();
                        }
                        else {
                            callback();
                        }
                    }
                });
            },
            (callback) => {
                for (let i = 0; i < hlt_chk.length; i++) {
                    params = {
                        HLTH_REQUEST_ID: hlt_chk[i]['req_id'],
                        HLTH_REQUEST_STATUS: hlt_chk[i]['status']
                    }

                    let query = queryFactory.fetchQuery('updatehltchkstatus');
                    oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                        if (err) {
                            logger.info("Error updating the health check request: " + err);
                            err = new error("500", "Internal Server Error", "Error updating the health check data ");
                            // callback(err);
                        }
                        else {
                            logger.info(`updating the health check request status ${hlt_chk[i]['req_id']}`);
                            output['updateHealthcheck'] = { result, outBinds, rowsAffected };

                        }
                    }, { autoCommit: true, rollbackNeeded: true })
                }
                callback();

            }
        ], (err, result) => {
            if (err) {
                output.errors = resArray;
                return res.status(500).json(output);
            } else {
                return res.status(200).json(healthcheckdata);
            }
        })

    },
    healthRequestDetails: function (req, res, next) {
        logger.info("##Vendor portal## - Getting all Health check details");
        let request_id = req.params.requestid;
        let url = config.iopServiceUrl + `/site/enodeb/healthcheck/request/+${request_id}`;
        let output = {};
        let resArray = new Array();
        var args = {
            params: {
                requestid: request_id,
            }
        }
        restClient.get(url, args, function (data, response) {
            logger.info("##Healthcheck##-Get details from Health check request id");
            if (data && data["enodeb_healthcheck_result"]) {
                res.status(200).json(data)
            }
            else {
                logger.info("## Health check ## => Error while getting health check request data  ");
                let err = new error('500', 'Internal Server Error', "Error while getting health check request data ");
                resArray.push(err);
                output.errors = data["errors"];
                res.status(500).json(output);
            }
        }, function (err) {
            logger.debug("## sites ## => Something went wrong while getting sites datain a particular date range ");
            let err1 = new error("500", "Internal server error", "Internal server Error while getting sites data in a particular date range");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });



    },

    
    getRoofTop: function (req, res, next) {
        logger.info("##Dangerous Site## => getting site roof top safety:");
        let siteUnid = req.params.siteUnid;
        let authHeader = config.app.authHeader;
        let output = {};
        let resArray = new Array();
        if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == null) {
            var err = new error("400", "Bad Request", "inspection requestid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let url = config.opsTrackerService.recordurl + `?recordtype=C2site&meta_universalid=${siteUnid}&retrieve=*&retrieveformat=simple&blankdefaultdates=true&splitmv=true`;
        var args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Authorization": authHeader,
                "Content-Type": "application/json"
            }
        };
        restClient.get(url, args, function (data, response) {
            logger.info("## Dangerous Site ## => getting site roof top safety:");
            if (data) {
                return res.status(200).json(data);
            } else {
                logger.info("## Dangerous Site ## =>Error while getting site roof top safety:");
                let err = new error('500', 'Internal Server Error', "Server Error while getting roof top safety info");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }, function (err) {
            logger.info("## Dangerous Site ## => Something went wrong while getting site roof top safety ");
            let err1 = new error("500", "Internal server error", "Internal server Error while getting site roof top safety info");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },
    getSiteHazards: function (req, res, next) {
        logger.info("##Dangerous Site## => getting site hazards:");
        let siteUnid = req.params.siteUnid;
        let authHeader = config.app.authHeader;
        let output = {};
        let resArray = new Array();
        if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == null) {
            var err = new error("400", "Bad Request", "inspection requestid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let url = config.opsTrackerService.siteHazardUrl + `/sitesurvey/gethazards?siteUnid=${siteUnid}`;
        var args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Authorization": authHeader,
                "Content-Type": "application/json"
            }
        };
        restClient.get(url, args, function (data, response) {
            logger.info("## Dangerous Site ## => getting site hazards:");
            if (data) {
                return res.status(200).json({ dangerousSite: data });
            } else {
                logger.info("## Dangerous Site ## =>Error while getting site hazards:");
                let err = new error('500', 'Internal Server Error', "Server Error while getting site hazards");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }, function (err) {
            logger.info("## Dangerous Site ## => Something went wrong while getting site hazards ");
            let err1 = new error("500", "Internal server error", "Internal server Error while getting site hazards");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },

    getPmListDetailsForVendorId: function(req, res, next){
        logger.info("##Vendor Portal## - Getting all PM List Items based on vendor mdg Id for bulk po Dashboard");

        var responseArr = new Array();
        var output = {};
        if (_.isEmpty(req.query.vendorId) || req.query.vendorId == 'undefined' || req.query.vendorId == 'null') {
            let err = new error("400", "Bad Request", `Required param vendor mdg Id cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        let query = queryFactory.fetchQuery('getPmListWithVendorId');

        let params = { vendorId: req.query.vendorId, year: req.query.year };
        console.log('params', params)
        new Promise((resolve, reject) => {
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.info("Error while Retrieving getPmListWithVendorId from DB: " + err);
                        err = new error("500", "Internal Server Error", "Error while Retrieving  getPmListWithVendorId");
                        reject(err);
                    }
                    else {
                        logger.info("Sucessfully retrieved  getPmListWithVendorId: " + req.query.vendorId);
                        resolve(result);
                    }
                }, {maxRows: 100000 });
        }).then(result => {
            logger.info("getPmListWithVendorId details")
            res.status(200).json({ listItems: result })
        }).catch((err) => {
            logger.info("Error while Retrieving getPmListWithVendorId from DB: " + err);
            responseArr.push(err);
            output.errors = responseArr;
            res.status(500).json(output)
        });

    },
    getPMListItemsForVP: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all PM List Items of pmList");
        var query = queryFactory.fetchQuery('getAllPMListItemsForVP');
        var responseArr = new Array();
        let itemIds = req.query.pmListIds;
        let siteName = req.query.siteName || null;
        let pmStatus = req.query.pmStatus || null;
        let loadOnlyPendingSites = req.query.loadOnlyPendingSites || null
        var output = {};
        var params = {};

        let siteSearchAlias = 'a.'

        if (_.isEmpty(itemIds) || itemIds == 'undefined' || itemIds == 'null') {
            var err = new error("400", "Bad Request", "Required param PM List ItemId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (pmStatus && pmStatus.toLowerCase() == 'requested') {
            query = queryFactory.fetchQuery('getAllPMListItems')
            siteSearchAlias = ''
        }
 
        itemIds = itemIds.split(',');
        params = itemIds;
        for (let i = 0; i < itemIds.length; i++)
            query += (i > 0) ? ", :" + i : ":" + i;
        query += ")";
        params = itemIds;

        if (siteName) {
            siteName = "%" + siteName.toLowerCase() + "%'"
            query += ` and lower(${siteSearchAlias}pm_location_name) like '` + siteName
        }

        if (loadOnlyPendingSites && loadOnlyPendingSites == 'true') {
            query += ` and a.pm_item_status in ('PENDING')`
        }

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMLists");
                logger.debug("Error in retriving PMLists: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(500).json(output);
            }
            else {
                var pmListItems = [];
                for (var i = 0; i < result.length; i++) {
                    pmListItems.push(result[i]);
                }
                logger.debug("Getting all PM List Items:" + pmListItems);
                res.status(200).json({ listItems: pmListItems });
            }
        });
    },
    getAnteenaInformationForSite: async function (req, res, next){
        let output = {};
        let errArray = new Array();
        let siteUnid=req.params.siteUnid;
    
        try {        
            let url =config.iopServiceUrl+`/site/${siteUnid}/towerdetails`;
            let args = {
                parameters: {},
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                }
            };
            logger.info("## Work Order ## => Getting Anteena Information for site " + url);
    
           await restClient.get(url, args, function (data, response) {
                if (data && data.hasOwnProperty('towerdetails')) {
                    logger.info(`## Work Order ## => Successfully Received Anteena Information${data}`);
                    return res.status(200).json(data);
                }  else {
                    logger.info("## Work Order ## => Something went wrong while fetching Anteena Information from API "+ data);
                    let err1 = new Error(500, "Internal server error", "Something went wrong while fetching the Anteena Information");
                    errArray.push(err1);
                    output.errors = errArray;
                    res.status(404).json(output);
                }
            }, function (err) {
                logger.info("## Work Order ## => Error occurred while fetching the Anteena Information data" + err);
                let err1 = new Error(500, "Internal server error", "Internal server error occured while fetching Anteena Information data");
                errArray.push(err1);
                output.errors = errArray;
                res.status(500).json(output);
            });
            
        } catch (error) {
            logger.info("## Work Order ## => Error fetching markets: " + error);
            let err1 = new Error(500, "Internal server error", "Could not retrieve Anteena Information, please try again");
            errArray.push(err1);
            output.errors = errArray;
            res.status(500).json(output);
        }
    }
,
    getActiveSites: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all PM List active sites for a vendor");
        var query = queryFactory.fetchQuery('getActiveSites');
        var responseArr = new Array();
        let subMarket = req.query.submarket || null;
        let vendorId = req.query.vendorId || null;
        let mgrId = req.query.mgrId || null;
        let itemIds = req.query.poItemIds || null;
        let year = req.query.year || null
        var output = {};
        var params = {};

        if (year) {
            year = year * 1;
            if (!(year > 0)) {
                year = new Date().getUTCFullYear()
            }
        } else {
            year = new Date().getUTCFullYear()
        }


        if (_.isEmpty(subMarket) || subMarket == 'undefined' || subMarket == 'null') {
            var err = new error("400", "Bad Request", "Required param subMarket cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == 'null') {
            var err = new error("400", "Bad Request", "Required param vendorId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(mgrId) || mgrId == 'undefined' || mgrId == 'null') {
            var err = new error("400", "Bad Request", "Required param mgrId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        params = [subMarket.toLowerCase(), vendorId, mgrId.toLowerCase(), year, year - 1]

        if (itemIds) {
            let pmChildItemIdMap = {};
            pmPOTypeRefData.forEach(i => {
                if (i.CHILD_PM_TYPE_ID) {
                    pmChildItemIdMap[i.CHILD_PM_TYPE_ID + ''] = i.CHILD_ITEM_ID;
                }
            })
            query += ' and vpi.PO_ITEM_ID in ('
            itemIds = itemIds.split(',');
            itemIds = itemIds.map(i => pmChildItemIdMap[i + ''])
            params = [...params, ...itemIds];
            for (let i = 5; i < params.length; i++)
                query += (i > 5) ? ", :" + i : ":" + i;
            query += ")";
        }

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMLists");
                logger.debug("Error in retriving PMLists: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(500).json(output);
            }
            else {
                var pmListItems = [];
                for (var i = 0; i < result.length; i++) {
                    pmListItems.push(result[i]);
                }
                logger.debug("Getting all active PM List Items:" + pmListItems);
                res.status(200).json({ listItems: pmListItems });
            }
        });
    },

    getPMListItemsForVPSearch: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all PM List Itemsbased on search");
        var query = queryFactory.fetchQuery('getAllPMListItemsForVPSearch');
        var responseArr = new Array();
        let vendorId = req.query.vendorId;
        let search = req.query.search || '';
        let year = req.query.year || null;
        let latitude = req.query.latitude || null;
        let longitude = req.query.longitude || null;
        let county = req.query.county || null;
        var output = {};
        var params = {};

        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == 'null') {
            var err = new error("400", "Bad Request", "Required param PM List ItemId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (year) {
            year = year * 1;
            if (!(year > 0)) {
                year = new Date().getUTCFullYear()
            }
        } else {
            year = new Date().getUTCFullYear()
        }

        params = { vendorId, year };

        search = "'%" + search.toUpperCase() + "%'";
        query = query.split('searchQuery').join(search)

        if (latitude && longitude) {
            let degreeToRadians = 57.29577951;
            let mileRadius = 3963;
            let kmRadius = 6387.7;

            latitude = '' + latitude
            latitude = latitude.slice(0, latitude.length)
            let lastVal = latitude.slice(latitude.length - 1)
            lastVal == '9' ? lastVal = lastVal * 1 - 1 : lastVal = lastVal * 1 + 1
            latitude = latitude.slice(0, latitude.length) + lastVal
            latitude *= 1;

            query += ` where ROUND((NVL(${mileRadius},0) * ACOS((sin(NVL(${latitude},0) / ${degreeToRadians}) * SIN(NVL(vall.site_latitude,0) / ${degreeToRadians})) +
        (COS(NVL(${latitude},0) / ${degreeToRadians}) * COS(NVL(vall.site_latitude,0) / ${degreeToRadians}) *
         COS(NVL(vall.SITE_LONGITITUDE,0) / ${degreeToRadians} - NVL(${longitude},0)/ ${degreeToRadians}))))) < 5` //5 mile radius
        }

        if (county) {
            (latitude && longitude) ? query += ' and ' : query += ' where '
            query += ` upper(site_county) like '%${county.toUpperCase()}%'`
        }

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMLists");
                logger.debug("Error in retriving PMLists: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(500).json(output);
            }
            else {
                var pmListItems = [];
                for (var i = 0; i < result.length; i++) {
                    pmListItems.push(result[i]);
                }
                logger.debug("Getting all PM List Items:" + pmListItems);
                res.status(200).json({ listItems: pmListItems });
            }
        });
    },

    getNotifications: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all PM List Itemsbased on search");
        var query = queryFactory.fetchQuery('getNotifications');
        var category = req.query.category || 'NVP';
        var responseArr = new Array();
        var output = {};
        var params = {};

        params = {category};

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving notifications");
                logger.debug("Error in retriving notifications: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(500).json(output);
            }
            else {
                var notificationsList = [];
                for (var i = 0; i < result.length; i++) {
                    notificationsList.push(result[i]);
                }
                logger.debug("Getting all notifications:" + notificationsList);
                res.status(200).json({ notifications: notificationsList });
            }
        });
    },

    getPMListsForVP: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all PM List Items based on PM type");
        let query = queryFactory.fetchQuery('getPMListsForVP');
        let responseArr = new Array();
        let pm_type = req.query.pmType || null;
        let vendor_id = req.query.vendorId || null;
        let year = req.query.year || null;
        let output = {};
        let params = [];

        if (year) {
            year = year * 1;
            if (!(year > 0)) {
                year = new Date().getUTCFullYear()
            }
        } else {
            year = new Date().getUTCFullYear()
        }

        if (_.isEmpty(vendor_id) || vendor_id == 'undefined' || vendor_id == 'null') {
            let err = new error("400", "Bad Request", "Required param Vendor cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        async.series([
            function (callback) {
                params = params.concat(vendor_id);
                params = params.concat(year)
                if (pm_type) {
                    query += 'and vr.PM_TYPE_NAME IN (';
                    params = params.concat(...pm_type.toUpperCase().split(','));
                    for (let i = 2; i < params.length; i++)
                        query += (i > 2) ? ", :" + i : ":" + i;
                    query += ")";
                }

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMListItemss");
                        logger.debug("Error in retriving PMListItemss: " + err);
                        callback(err);
                    }
                    else {
                        let pmLists = [];
                        for (let i = 0; i < result.length; i++) {
                            pmLists.push(result[i]);
                        }
                        logger.debug("Getting all PM List Items:" + pmLists);
                        output['pmLists'] = pmLists;
                        callback();
                    }
                });
            },
            function (callback) {
                logger.info("Getting all PM Ref Data");
                query = queryFactory.fetchQuery('getPMRefTableData');
                params = {};

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" No po bussiness info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned PMReference field values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        pmRefList = [];
                        for (let i = 0; i < result.length; i++) {
                            pmRefList.push(result[i]);
                        }
                        output['pmRefList'] = pmRefList
                        logger.debug("Getting all PM Reference Values:" + pmRefList.length + 'items');
                        callback();
                    }
                });
            },
            function (callback) {
                logger.info("Getting all PM VZ Review button pmlists Data");
                query = queryFactory.fetchQuery('getPendingVendorActionPMlists');
                params = { vendorId: vendor_id, pmlistYear: year };

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" No po bussiness info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned VZReview button pmList values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        let vzReviewPMlists = [];
                        for (let i = 0; i < result.length; i++) {
                            if (result[i] && result[i].PM_LIST_ID) {
                                vzReviewPMlists.push(result[i].PM_LIST_ID);
                            }
                        }
                        output['vzReviewPMlists'] = vzReviewPMlists
                        logger.debug("Getting all PM Reference Values:" + pmRefList.length + 'items');
                        callback();
                    }
                });
            },
            function (callback) {
                logger.info("Getting all PM Template Ref Data");
                query = queryFactory.fetchQuery('getPMTemplateRefTableData');
                params = {};

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" No potemplate ref data info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned PM Template Reference field values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        let pmTemplateRefList = [];
                        for (let i = 0; i < result.length; i++) {
                            pmTemplateRefList.push(result[i]);
                        }
                        output['pmTemplateRefList'] = pmTemplateRefList
                        logger.debug("Getting all PM Template Reference Values:" + pmTemplateRefList.length + 'items');
                        callback();
                    }
                });
            },
            function (callback) {
                let query = queryFactory.fetchQuery('getPMListYears');
                oraUtil.execute(query, {}, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMList Years");
                        logger.debug("Error in retriving PMList Years: " + err);
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        pmListYears = [];
                        for (var i = 0; i < result.length; i++) {
                            if (result[i] && result[i].YEAR) {
                                pmListYears.push(result[i].YEAR);
                            }
                        }
                        logger.debug("Getting all PM List years:" + pmListYears);
                        output['pmListYears'] = pmListYears;
                        callback();
                    }
                });
            },
            function (callback) {
                if (!(output.pmLists && output.pmLists.length)) {
                    output['pmListItemsStatusCount'] = []
                    callback();
                } else {
                    query = queryFactory.fetchQuery('getStatusCountForPMListItems').replace('VENDORPM_LIST_ITEM_IOP', 'VENDORPM_LIST_ITEM_PS');
                    params = [];

                    let POPMLists = [];
                    let emptyPMLists = [];
                    output.pmLists.forEach(i => (i.PO_NUM && i.PM_TYPE_NAME != 'GO95') ? POPMLists.push(i) : emptyPMLists.push(i))

                    params = POPMLists.map(item => item.PM_LIST_ID);
                    for (let i = 0; i < params.length; i++)
                        query += (i > 0) ? ", :" + i : ":" + i;
                    query += " ) GROUP BY PM_LIST_ID,PM_ITEM_STATUS";

                    if (emptyPMLists.length > 0) {
                        query += ' union '
                        if (POPMLists.length == 0) {
                            query = ''
                        }
                        query += queryFactory.fetchQuery('getStatusCountForPMListItems')
                        let emptyPMListIds = emptyPMLists.map(item => item.PM_LIST_ID);
                        for (let i = params.length; i < [...params, ...emptyPMListIds].length; i++)
                            query += (i > params.length) ? ", :" + i : ":" + i;
                        query += " ) and INCLUDED_IN_PMLIST='Y' GROUP BY PM_LIST_ID,PM_ITEM_STATUS";
                        params = params.concat(emptyPMListIds)
                    }

                    oraUtil.execute(query, params, function (err, result) {
                        if (err) {
                            output = {};
                            err = new error("500", "Internal Server Error", "Error retriving PMListItems Status Count");
                            logger.debug("Error in retriving PMListItemss: " + err);
                            callback(err);
                        }
                        else {
                            let pmListItemsStatusCount = [];
                            for (let i = 0; i < result.length; i++) {
                                pmListItemsStatusCount.push(result[i]);
                            }
                            logger.debug("Getting all PM List Items:" + pmListItemsStatusCount);
                            output['pmListItemsStatusCount'] = pmListItemsStatusCount;
                            callback();
                        }
                    });
                }
            },
            function (callback){
                logger.info("Getting 1erp flag from config ref table");
                query = queryFactory.fetchQuery('getErpfromConfig');
                oraUtil.execute(query, {}, function (err, result) {
                    if (err) {
                        logger.debug(" Internal Server Error ");
                        let err = new error('500', 'Internal Server Error', "Error retreiving 1erp flag");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        output['erpFlag'] = result && result.length > 0 ? result[0].ATTRIBUTE_VALUE : 'N'
                        logger.debug("Successfully retreived 1erp flag from config ref table:");
                        callback();
                    }
                });
            }
        ], function (err, result) {
            if (err) {
                let Err = new error('500', 'Internal sever error', err);
                logger.error(Err);
                responseArr.push(err);
                output.error = responseArr
                res.status(500).json(output);
            } else {
                return res.status(200).json(output);
            }
        });
    },
    getPMInspectionAttributes: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting the Pm inspection attributes");
        let query = queryFactory.fetchQuery('getPMInspectionAttributes');
        let resArray = new Array();
        let output = {};
        let pm_type = req.query.pmType || null;
        let template_name = req.query.tmpltName || null;
        let site_unid = req.query.siteUnid || null;
        let params = {};
        let equipmentData, attributeData = [null, null];
        let attributeResult = {};
        if (pm_type) {
            if (_.isEmpty(pm_type) || pm_type == 'undefined' || pm_type == 'null') {
                var err = new error("400", "Bad Request", "Required param PM Type cannot be null/undefined");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
        }
        if (template_name) {
            if (_.isEmpty(template_name) || template_name == 'undefined' || template_name == 'null') {
                var err = new error("400", "Bad Request", "Required param template name cannot be null/undefined");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
        }
        params = { pm_type: pm_type.toUpperCase(), template_name: template_name.toUpperCase() }

        async.series([
            (callback) => {
                let url = '';
                if (pm_type == "HVAC PM") {
                    if(process.env.NODE_ENV == "staging")
                    url = `http://txsliopsa1v.nss.vzwnet.com:8080/emis/site/${site_unid}/hvac`;
                    else
                    url = `${config.iopServiceUrl}/emis/site/${site_unid}/hvac`;
                } else {
                    if(process.env.NODE_ENV == "staging")
                    url = `http://txsliopsa1v.nss.vzwnet.com:8080/emis/site/${site_unid}/generator`;
                    else
                    url = `${config.iopServiceUrl}/emis/site/${site_unid}/generator`;
                }

                let args = {
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## Equipment Details ## => URL :", url);

                restClient.get(url, args, function (data, response) {
                    logger.info("## Equipment Details ## => Data Retrived :");
                    if (data.errors || data.length == 0) {
                        logger.info("## Equipment Details ## => Something went wrong while getting data for the Equipment");
                        let err1 = new error("500", "Internal server error", "Internal server error occured while getting data for the Equipment");
                        resArray.push(err1);
                        output.errors = resArray;
                        callback(err1)
                    } else if(data.hvacs){
                        equipmentData = data;
                        callback()
                    }
                    else{
                        let  params = {site_unid: site_unid, pmType: pm_type.toUpperCase().split(' ')[0] }

                        let query1 = queryFactory.fetchQuery('getEquipmentInfo');
                        oraUtil.execute(query1, params, function (err, result) {
                            if (err) {
                                err = new error("400", "Not Found", "Error getting Attribute data for given Pm type");
                                logger.debug("Error getting Attribute data for given Pm type : " + err);
                                resArray.push(err);
                                output.errors = resArray;
                                callback(err)
                            }
                            else {     
                                let hvacs = []
                                if(result && result.length>0){
                                hvacs=Object.values(result).reduce(function (acc, res) {
                                    acc[res.EQUIPMENT_UUID] = acc[res.EQUIPMENT_UUID] || {}
                                    acc[res.EQUIPMENT_UUID][res.EQUIPMENT_ATTRIBUTE_NAME]= res.EQUIPMENT_ATTRIBUTE_VALUE
                                    return acc
                                }, Object.create(null))
                                let h = new hvacUnitAttributes(Object.values(hvacs));
                                equipmentData ={hvacs : h};
                                 }
                                 else{
                                     equipmentData ={hvacs : hvacs};
                                 }
                                logger.debug("Getting all PM equipment data values:" );
                                callback()
                            }
                        });
                    }
                }, function (err) {
                    logger.debug("## Equipment Details ## => Something went wrong while getting data for the Equipment");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while getting data for the Equipment");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1)
                });
            },
            (callback) => {

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("400", "Not Found", "Error getting Attribute data for given Pm type");
                        logger.debug("Error getting Attribute data for given Pm type : " + err);
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err)
                    }
                    else {
                        attributeData = [];
                        for (let i = 0; i < result.length; i++) {
                            attributeData.push(result[i]);
                        }
                        logger.debug("Getting all PM Attribute values:" + attributeData);
                        callback()
                    }
                });
            }], (err, result) => {
                if (err) {
                    output.errors = resArray;
                    return res.status(err.status).json(output);
                } else {
                    output.pmInspectionData = { ...equipmentData, attributeResult: attributeData };
                    return res.status(200).json(output);
                }
            });
    },

    getPMTypeTemplateAttributes: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all active PMType Attributes");
        let query = queryFactory.fetchQuery('getPMTypeTemplateAttributes');
        let responseArr = new Array();
        let output = {};
        let pm_type = req.query.pmType || null;
        let po_item_id = req.query.poItemId || null;
        let year = req.query.year;
        let params = {};

        if (pm_type) {
            if (_.isEmpty(pm_type) || pm_type == 'undefined' || pm_type == 'null') {
                var err = new error("400", "Bad Request", "Required param PM Type cannot be null/undefined");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }
            params = { pm_type: pm_type.toUpperCase() }
        } else {
            if (_.isEmpty(po_item_id) || po_item_id == 'undefined' || po_item_id == 'null') {
                var err = new error("400", "Bad Request", "Required param po_item_id cannot be null/undefined");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }
            query = query.replace('vpr.PM_TYPE_NAME=:PM_TYPE', ' vtr.PO_ITEM_ID=:po_item_id')
            params = { po_item_id: po_item_id.toUpperCase() }
        }

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("400", "Not Found", "PMType attributes are not found");
                logger.debug("Error in getting all PMType attributes: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(400).json(output);
            }
            else {
                let pmTypeAttributeList = [];
                for (let i = 0; i < result.length; i++) {
                    pmTypeAttributeList.push(result[i]);
                }
                logger.debug("Getting all PM Attribute values:" + pmTypeAttributeList);
                res.status(200).json(pmTypeAttributeList);
            }
        });
    },

    getPMTypesRefConfigData: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting getPMTypesRefConfigData info");
        let query = queryFactory.fetchQuery('getPMTypesRefConfigData');
        let responseArr = new Array();
        let output = {};
        let id = req.query.id || null;
        let type = req.query.type || null;
        let params = {};

        if (_.isEmpty(id) || id == 'undefined' || id == 'null') {
            var err = new error("400", "Bad Request", "Required param id cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (type) {
            query += ` and ATTRIBUTE_TYPE in (`;
            type.split(',').forEach((i, ind) => query += `'${i}'` + (ind < type.split(',').length - 1 ? ',' : ''))
            query += ')'
        }

        params = { id };

        oraUtil.execute(query, params, function (err, twrResult) {
            if (err) {
                err = new error("400", "Not Found", "Tower PMType ref attributes are not found");
                logger.debug("Error in getting all Tower PMType ref attributes: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(400).json(output);
            }
            else {
                let getPMTypesRefConfigData = [];
                for (let i = 0; i < twrResult.length; i++) {
                    getPMTypesRefConfigData.push(twrResult[i]);
                }
                logger.info("Getting all PM TypesRefConfigDatarResult:" + getPMTypesRefConfigData.length);
                res.status(200).json({ pmTypesRefConfigData: getPMTypesRefConfigData });
            }
        });

    },


    getCountyListForSubMarket: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting county info");
        let query = queryFactory.fetchQuery('getCountyListForSubMarket');
        let responseArr = new Array();
        let output = {};
        let subMarket = req.query.subMarket || null;
        let params = {};

        if (_.isEmpty(subMarket) || subMarket == 'undefined' || subMarket == 'null') {
            var err = new error("400", "Bad Request", "Required param subMarket cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        params = { subMarket: subMarket.toUpperCase() }

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("400", "Not Found", "County info not found");
                logger.debug("Error in getting county info: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(400).json(output);
            }
            else {
                let countyList = [];
                for (let i = 0; i < result.length; i++) {
                    countyList.push(result[i].COUNTY);
                }
                logger.debug("Getting allcounty info for submarket:" + countyList);

                res.status(200).json({ countyList });
            }
        });

    },

    getTrainingMaterial: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting training documents info");
        let query = ''
        let responseArr = new Array();
        let output = {};
        let params = {};
        let erpFlag ="";

        async.series([
            (callback) => {
                logger.info("Getting 1erp flag from config ref table");
                query = queryFactory.fetchQuery('getErpfromConfig');
                oraUtil.execute(query, {}, function (err, result) {
                    if (err) {
                        logger.debug(" Internal Server Error ");
                        let err = new error('500', 'Internal Server Error', "Error retreiving 1erp flag");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        erpFlag = result && result.length > 0 ? result[0].ATTRIBUTE_VALUE : 'N'
                        logger.debug("Successfully retreived 1erp flag from config ref table:");
                        callback();
                    }
                });
            },
            (callback) => {
                if(erpFlag == "Y"){
                    query = queryFactory.fetchQuery('getTrainingMaterial');
                }else{
                    query = queryFactory.fetchQuery('getTrainingExceptERP');
                }
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("400", "Not Found", "Training info not found");
                        logger.debug("Error in getting Training info: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        res.status(400).json(output);
                    }
                    else {
                        let trainingList = [];
                        for (let i = 0; i < result.length; i++) {
                            trainingList.push(result[i]);
                        }
                        logger.debug("Getting all Training info:" + trainingList);
                        res.status(200).json({ trainingList });
                        // callback();
                    }
                });
            }
            ], (err, result) => {
                if (err) {
                    res.status(500).json(output);
                } 
                // else {
                //     res.status(200).json(output);
                // }
            });

       
    },

    inserPMTypeAttributesValues: function (req, res, next) {
        logger.info("##Vendor Portal## - Insert PMLists PMType Attribute values");
        let query = queryFactory.fetchQuery('inserPMTypeAttributesValues');
        let responseArr = new Array();
        let output = {};
        let params = {};
        let resArray = new Array();

        if (_.isEmpty(req.body) || req.body == 'undefined' || !(req.body.updatedData && req.body.updatedData.length > 0)) {
            var err = new error("400", "Bad Request", "data cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        let insertedData = req.body.updatedData;

        let unique_pm_list_item_combinations = {};
        let UNQ_PM_LIST_ID = [];
        let UNQ_PM_LIST_ITEM_ID = [];
        let UNQ_LAST_UPDATED_BY = [];
        insertedData.forEach(i => {
            if (!unique_pm_list_item_combinations[i.PM_LIST_ID + '-' + i.PM_LIST_ITEM_ID]) {
                unique_pm_list_item_combinations[i.PM_LIST_ID + '-' + i.PM_LIST_ITEM_ID] = [i.PM_LIST_ID, i.PM_LIST_ITEM_ID, i.LAST_UPDATED_BY];
            }
        })

        Object.values(unique_pm_list_item_combinations).forEach(i => {
            UNQ_PM_LIST_ID.push(i[0]);
            UNQ_PM_LIST_ITEM_ID.push(i[1]);
            UNQ_LAST_UPDATED_BY.push(i[2]);
        })

        params = {
            "PM_LIST_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_LIST_ID) },
            "PM_LIST_ITEM_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_LIST_ITEM_ID) },
            "PM_TEMPLATE_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TEMPLATE_ID) },
            "PM_TMPLT_ATTR_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_ID) },
            "PM_TMPLT_ATTR_NAME": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_NAME) },
            "PM_TMPLT_ATTR_UNID": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_UNID) },
            "PM_TMPLT_ATTR_OLD_VALUE": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_OLD_VALUE) },
            "PM_TMPLT_ATTR_NEW_VALUE": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_NEW_VALUE) },
            "PM_TMPLT_ATTR_NEW_VALUE_SENT": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_NEW_VALUE_SENT) },
            "PM_TMPLT_ATTR_ACTION": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_ACTION) },
            "LAST_UPDATED_BY": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.LAST_UPDATED_BY) },
            "ITEMCOUNT": insertedData.length,

            "UNQ_PM_LIST_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: UNQ_PM_LIST_ID },
            "UNQ_PM_LIST_ITEM_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: UNQ_PM_LIST_ITEM_ID },
            "UNQ_LAST_UPDATED_BY": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: UNQ_LAST_UPDATED_BY },
            "UNQ_ITEMCOUNT": UNQ_PM_LIST_ITEM_ID.length,
            "RESULT_MSG": { dir: oracledb.BIND_OUT, type: oracledb.STRING }
        }

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                let errorList = (err + '').split('\n');
                let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20002') || errorDetails.includes('ORA-20003')));
                if (errorData) {
                    err = errorData.split(':')[2];
                } else {
                    err = err + '';
                }
                err = new error("400", "Something went wrong while inserting PMType Attributes values.Please check the data.", "" + errorData);
                logger.debug("Error in inserting VP Attribute data: " + err);
                resArray.push(err);
                output.Error = resArray;
                res.status(400).json(output);
            }
            else {
                res.status(200).json(outbinds);
            }
        }, { rollbackNeeded: true });
    },

    pmTemplateDownload: function (req, res, next) {

        logger.info("##Vendor Portal## - pm template download");


        let pmType = req.body.postRequestItems[0].PM_TYPE;
        let count = req.body.postRequestItems ? req.body.postRequestItems.length + 2 : 2
        var output = {};
        var params = {};
        var responseArr = [];
        if (_.isEmpty(pmType) || pmType == 'undefined' || pmType == 'null' || !req.body || !req.body.postRequestItems) {
            var err = new error("400", "Bad Request", "Required param pmType cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        if (pmType === 'GENERATOR PM') {
            XlsxPopulate.fromFileAsync(templateUrlGenerator)
                .then(workbook => {
                    // Modify the workbook.
                    var formedObj = {}
                    var range = {}

                    formedObj["PO_NUM"] = req.body.postRequestItems.map(li => [li["PO_NUM"]])
                    range["PO_NUM"] = workbook.sheet(0).range("A2:A" + count)
                    range["PO_NUM"].value(formedObj["PO_NUM"])
                    formedObj["SITE_ID"] = req.body.postRequestItems.map(li => [li["SITE_ID"]])
                    range["SITE_ID"] = workbook.sheet(0).range("B2:B" + count)
                    range["SITE_ID"].value(formedObj["SITE_ID"])
                    formedObj["MDG_ID"] = req.body.postRequestItems.map(li => [li["MDG_ID"]])
                    range["MDG_ID"] = workbook.sheet(0).range("C2:C" + count)
                    range["MDG_ID"].value(formedObj["MDG_ID"])
                    formedObj["PO_LINE_NUM"] = req.body.postRequestItems.map(li => [li["PO_LINE_NUM"]])
                    range["PO_LINE_NUM"] = workbook.sheet(0).range("D2:D" + count)
                    range["PO_LINE_NUM"].value(formedObj["PO_LINE_NUM"])
                    formedObj["PS_LOCATION_ID"] = req.body.postRequestItems.map(li => [li["PS_LOCATION_ID"]])
                    range["PS_LOCATION_ID"] = workbook.sheet(0).range("E2:E" + count)
                    range["PS_LOCATION_ID"].value(formedObj["PS_LOCATION_ID"])
                    formedObj["manufacturer"] = req.body.postRequestItems.map(li => [li["manufacturer"]])
                    range["manufacturer"] = workbook.sheet(0).range("I2:I" + count)
                    range["manufacturer"].value(formedObj["manufacturer"])
                    formedObj["model"] = req.body.postRequestItems.map(li => [li["model"]])
                    range["model"] = workbook.sheet(0).range("J2:J" + count)
                    range["model"].value(formedObj["model"])
                    formedObj["serialnum"] = req.body.postRequestItems.map(li => [li["serialnum"]])
                    range["serialnum"] = workbook.sheet(0).range("K2:K" + count)
                    range["serialnum"].value(formedObj["serialnum"])
                    formedObj["fuel_type1"] = req.body.postRequestItems.map(li => [li["fuel_type1"]])
                    range["fuel_type1"] = workbook.sheet(0).range("L2:L" + count)
                    range["fuel_type1"].value(formedObj["fuel_type1"])
                    formedObj["ac_voltage"] = req.body.postRequestItems.map(li => [li["ac_voltage"]])
                    range["ac_voltage"] = workbook.sheet(0).range("M2:M" + count)
                    range["ac_voltage"].value(formedObj["ac_voltage"])
                    formedObj["ac_current"] = req.body.postRequestItems.map(li => [li["ac_current"]])
                    range["ac_current"] = workbook.sheet(0).range("N2:N" + count)
                    range["ac_current"].value(formedObj["ac_current"])
                    formedObj["oil_level"] = req.body.postRequestItems.map(li => [li["oil_level"]])
                    range["oil_level"] = workbook.sheet(0).range("S2:S" + count)
                    range["oil_level"].value(formedObj["oil_level"])
                  


                    return workbook.toFileAsync(templateUrlHvacOutput)
                })
                .then(() => {
                    fs.readFile(templateUrlHvacOutput, (err, data) => {

                        if (err) throw err;
                        let encodedData = data.toString('base64');

                        return res.status(200).json({
                            templateName: "GENERATOR ATTRIBUTES CHECKLIST WITH DATA",
                            templateType: "xlsx",
                            templateData: "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64," + encodedData
                        })
                    })
                })
        }
        else if (pmType === 'HVAC PM') {

            XlsxPopulate.fromFileAsync(templateUrlHvac)
                .then(workbook => {
                    // Modify the workbook.
                    var formedObj = {}
                    var range = {}
                    let newArr = []
                    req.body.postRequestItems.forEach(i => {
                        let recCount = Object.keys(i).filter(val => val && val.includes('MODEL_'))
                        for (let j = 0; j < recCount.length; j++) {
                            newArr.push({
                                "PO_NUM": i.PO_NUM,
                                "MDG_ID" :i.MDG_ID,
                                "PO_LINE_NUM": i.PO_LINE_NUM,
                                "PM_TYPE": i.PM_TYPE,
                                "SITE_ID": i.SITE_ID,
                                "HVAC_CONTROLLER_TYPE":i.HVAC_CONTROLLER_TYPE,
                                "HVAC_CONTROLLER_MODEL":i.HVAC_CONTROLLER_MODEL,
                                "PS_LOCATION_ID": i.PS_LOCATION_ID,
                                "MODEL": i[`MODEL_${j + 1}`],
                                "SERIAL": i[`SERIAL_${j + 1}`],
                                "SIZE": i[`SIZE_${j + 1}`],
                                "TYPE": i[`TYPE_${j + 1}`],
                                "REFRIGERENT": i[`REFRIGERENT_${j + 1}`]

                            })
                        }


                    })
                    let count = newArr ? newArr.length + 2 : 2
                    formedObj["PO_NUM"] = newArr.map(li => [li["PO_NUM"]])
                    range["PO_NUM"] = workbook.sheet(0).range("A2:A" + count)
                    range["PO_NUM"].value(formedObj["PO_NUM"])
                    formedObj["SITE_ID"] = newArr.map(li => [li["SITE_ID"]])
                    range["SITE_ID"] = workbook.sheet(0).range("B2:B" + count)
                    range["SITE_ID"].value(formedObj["SITE_ID"])
                    formedObj["MDG_ID"] = newArr.map(li => [li["MDG_ID"]])
                    range["MDG_ID"] = workbook.sheet(0).range("C2:C" + count)
                    range["MDG_ID"].value(formedObj["MDG_ID"])
                    formedObj["PO_LINE_NUM"] = newArr.map(li => [li["PO_LINE_NUM"]])
                    range["PO_LINE_NUM"] = workbook.sheet(0).range("D2:D" + count)
                    range["PO_LINE_NUM"].value(formedObj["PO_LINE_NUM"])
                    formedObj["PS_LOCATION_ID"] = newArr.map(li => [li["PS_LOCATION_ID"]])
                    range["PS_LOCATION_ID"] = workbook.sheet(0).range("E2:E" + count)
                    range["PS_LOCATION_ID"].value(formedObj["PS_LOCATION_ID"])
                    formedObj["HVAC_CONTROLLER_TYPE"] = newArr.map(li => [li["HVAC_CONTROLLER_TYPE"]])
                    range["HVAC_CONTROLLER_TYPE"] = workbook.sheet(0).range("I2:I" + count)
                    range["HVAC_CONTROLLER_TYPE"].value(formedObj["HVAC_CONTROLLER_TYPE"])
                    formedObj["HVAC_CONTROLLER_MODEL"] = newArr.map(li => [li["HVAC_CONTROLLER_MODEL"]])
                    range["HVAC_CONTROLLER_MODEL"] = workbook.sheet(0).range("J2:J" + count)
                    range["HVAC_CONTROLLER_MODEL"].value(formedObj["HVAC_CONTROLLER_MODEL"])
                    formedObj["MODEL"] = newArr.map(li => [li["MODEL"]])
                    range["MODEL"] = workbook.sheet(0).range("K2:K" + count)
                    range["MODEL"].value(formedObj["MODEL"])
                    formedObj["SERIAL"] = newArr.map(li => [li["SERIAL"]])
                    range["SERIAL"] = workbook.sheet(0).range("L2:L" + count)
                    range["SERIAL"].value(formedObj["SERIAL"])
                    formedObj["SIZE"] = newArr.map(li => [li["SIZE"]])
                    range["SIZE"] = workbook.sheet(0).range("N2:N" + count)
                    range["SIZE"].value(formedObj["SIZE"])
                    formedObj["TYPE"] = newArr.map(li => [li["TYPE"]])
                    range["TYPE"] = workbook.sheet(0).range("M2:M" + count)
                    range["TYPE"].value(formedObj["TYPE"])
                    formedObj["REFRIGERENT"] = newArr.map(li => [li["REFRIGERENT"]])
                    range["REFRIGERENT"] = workbook.sheet(0).range("O2:O" + count)
                    range["REFRIGERENT"].value(formedObj["REFRIGERENT"])              



                    return workbook.toFileAsync(templateUrlHvacOutput)
                })
                .then(() => {
                    fs.readFile(templateUrlHvacOutput, (err, data) => {

                        if (err) throw err;
                        let encodedData = data.toString('base64');

                        return res.status(200).json({
                            templateName: "HVAC ATTRIBUTES CHECKLIST WITH DATA",
                            templateType: "xlsx",
                            templateData: "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64," + encodedData
                        })
                    })
                })
        }

    },

    getPMListItemsForPendingWorkOrderSites: function (req, res, next) {
        logger.info("##IOP## - Getting PM List Completed Sites");
        var query = queryFactory.fetchQuery('getPMListItemsForPendingWorkOrderSites');
        let vendorId = req.query.vendorId;
        var output = {};
        var params = {};

        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == 'null') {
            var err = new error("400", "Bad Request", "Required param vendor Id cannot be null/undefined");
            output.Error = err;
            return res.status(400).json(output);
        }

        params = { vendorId };

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMLists sites that are completed");
                logger.debug("Error in retriving PMLists sites that are completed: " + err);
                output.Error = err;
                res.status(500).json(output);
            }
            else {
                var pmListItems = [];
                for (var i = 0; i < result.length; i++) {
                    pmListItems.push(result[i]);
                }
                logger.debug("Getting all PM List Items that are completed:" + pmListItems);
                res.status(200).json({ listItems: pmListItems });
            }
        });
    },

    getExpenseProjIdData: function (req, res, next) {
        logger.debug("## IOP ## => Getting Expense ProjId of a mgr in SubMarkets Lists :");
        let authHeader = config.app.authHeader;
        let output = {};
        let submarket = req.query.submarket || null;
        let mgrid = req.query.mgrid || null;
        let resArray = new Array();
        let url = "";
        if(routeToIop == "Y"){
               url = `${config.iopServiceUrl}/vwrs/wbsIds?submarket=${submarket}&mgrid=${mgrid}`;
        }else{
                url = config.opsTrackerService.url;
        }

        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == 'null') {
            var err = new error("400", "Bad Request", "Required param submarket cannot be null/undefined");
            output.Error = err;
            return res.status(400).json(output);
        }
        if (_.isEmpty(mgrid) || mgrid == 'undefined' || mgrid == 'null') {
            var err = new error("400", "Bad Request", "Required param mgrid cannot be null/undefined");
            output.Error = err;
            return res.status(400).json(output);
        }
         let params = {
            api_recordtype: "custom_expenseProjectIDs", submarket, mgrid
                }
        
        let args = {
            parameters: routeToIop == "Y" ? {} : params ,
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
                "IOPUSERID" : req.headers.iopuserid
            }
        };
        let expenseProjIdData = [];

        restClient.get(url, args, function (data, response) {
            logger.debug("## IOP ## => Recieved ExpenseProjId at submarket level")
            if (data && data.data && data.data.listitems && Object.keys(data.data.listitems).length > 0) {
                let expenseResp = data.data.listitems
                let wbs = []
                if (expenseResp["wbscodes"]) {
                    wbs = expenseResp.wbscodes
                    delete expenseResp.wbscodes
                }
                expenseProjIdData = Object.values(expenseResp)
                res.status(200).json({ expenseProjIdData, wbscodes : wbs });
            } else {
                logger.debug("## IOP ## => No data found for vendors ");
                let err = new error('500', 'Internal Server Error', "Server has not returned empty ExpenseProjId data for subMarket field values");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json(output);
            }
        }, function (err) {
            logger.debug("## IOP ## => Internal server error occured while fetching the ExpenseProjIds ");
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the ExpenseProjIds");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },

    getExistingPMlistItemsToCreatePMlist: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all PM List Items that are already completed");
        var responseArr = new Array();
        let vendorId = req.query.vendorId;
        let year = req.query.year || null;
        var output = {};
        var params = {};

        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == 'null') {
            var err = new error("400", "Bad Request", "Required param VendorId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (year) {
            year = year * 1;
            if (!(year > 0)) {
                year = new Date().getUTCFullYear()
            }
        }

        params = { vendorId };

        if (year) {
            params = { ...params, year }
        } else {
            year = year = new Date().getUTCFullYear()
            params = { ...params, year }
        }
        let pmListItems = [];
        let inspectionDetailsItems = [];

        async.parallel([(callback) => {
            let query = queryFactory.fetchQuery('getExistingPMlistItemsToCreatePMlist');
            query += ' and vl.PM_LIST_YEAR=:year'

            logger.info("Getting rows count for template table pmTypes data ");
            let splitQuery = 'select count(*) as count from ' + query.split('FROM')[1];

            oraUtil.execute(splitQuery, params, function (err, countResult) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error retriving PMList Items count");
                    logger.debug("Error in getting PMList Sites count: " + err);
                    responseArr.push(err);
                    output.Error = responseArr;
                    callback(responseArr);
                }
                else {
                    logger.info("Retrived template lsit count data:" + countResult[0].COUNT);
                    let count = countResult[0]['COUNT'];
                    oraUtil.execute(query, params, function (err, result) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error retriving PMList Items");
                            logger.debug("Error in retriving PMList items: " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            callback(err)
                        }
                        else {
                            for (var i = 0; i < result.length; i++) {
                                pmListItems.push(result[i]);
                            }
                            logger.debug("Getting all PM List Items:" + pmListItems.length);
                            callback();
                        }
                    }, { maxRows: count + 10000 });
                }
            });
        },
        (callback) => {
            let query = queryFactory.fetchQuery('getCompletedTowerInspectionData')
            query = query.replace('select', 'select vl.PO_STATUS,vl.PM_LIST_NAME,vl.BUYER, vl.BUYER_ID,vl.PS_ITEM_ID,vl.SUB_MARKET,vl.po_num,vl.MANAGER_ID,vl.MANAGER,vl.BUYER_EMAIL,vl.MANAGER_EMAIL, ');
            query = query.replace('where', ', vendorpm_list vl where');
            query = query.split('=:pmListId')[0] + `=vl.pm_list_id and vl.vendor_id=:vendorId and vl.pm_list_year=:year and 
            lower(vdtls.ATTRIBUTE_CATEGORY) in ('4-3','4-2','minor maintenance')`
            logger.info("Getting rows count for inspection table pmTypes data ");
            let splitQuery = 'select count(*) as count from vendorpm_List_item_iop' + query.split('from vendorpm_List_item_iop')[1];

            oraUtil.execute(splitQuery, params, function (err, countResult) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error retriving PMList Items count from inspection details table");
                    logger.debug("Error in getting PMList Sites count: " + err);
                    responseArr.push(err);
                    output.Error = responseArr;
                    callback(responseArr);
                }
                else {
                    logger.info("Retrived template lsit count data inspection details table:" + countResult[0].COUNT);
                    let count = countResult[0]['COUNT'];
                    oraUtil.execute(query, params, function (err, result) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error retriving PMList Items from inspection details table");
                            logger.debug("Error in retriving PMList items inspection details table: " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            callback(err)
                        }
                        else {
                            for (var i = 0; i < result.length; i++) {
                                inspectionDetailsItems.push(result[i]);
                            }
                            logger.debug("Getting all PM List Items:" + inspectionDetailsItems.length);
                            callback();
                        }
                    }, { maxRows: count + 10000 });
                }
            });
        }], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json(output);
            } else {
                return res.status(200).json({ listItems: pmListItems, inspectionDetailsItems })
            }
        });

    },

    getPMlistItemsToUpdateVP: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all PM List Items that are already completed");
        var query = queryFactory.fetchQuery('getPMlistItemsToUpdateVP');
        var responseArr = new Array();
        let itemIds = req.query.pmListIds;
        let pmType = req.query.pmType || null
        var output = {};
        var params = {};
        let validPMTypes = {};
        pmPOTypeRefData.forEach(i => validPMTypes[i['EQUIPMENT_TYPE']] = i['EQUIPMENT_TYPE']);
        validPMTypes = Object.keys(validPMTypes)

        if (_.isEmpty(itemIds) || itemIds == 'undefined' || itemIds == 'null') {
            var err = new error("400", "Bad Request", "Required param PM ListId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        } else {
            itemIds = itemIds.split(',').map(i => i.trim())
        }

        params = itemIds;
        for (let i = 0; i < itemIds.length ; i++)
            query += (i > 0) ? ", :" + i : ":" + i;
        query += ")";

        let countQuery = 'select count(*) as COUNT from' + query.split('FROM')[1];

        oraUtil.execute(countQuery, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMLists Items count");
                logger.debug("Error in retriving PMList items count: " + err);
                responseArr.push(err);
                output.errors = responseArr;
                res.status(500).json(output);
            } else {
                let countVal = result[0].COUNT
                 params = [...itemIds]
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMLists Items");
                        logger.debug("Error in retriving PMList items: " + err);
                        responseArr.push(err);
                        output.errors = responseArr;
                        res.status(500).json(output);
                    }
                    else {
                        var pmListItems = [];
                        let sitesData = result;
                        let siteinfo = {}
                        logger.debug("Getting all PM List Items:" + result.length);
                        res.status(200).json({ listItems: result });
                    }
                }, { maxRows: countVal + 100 });
            }
        });
    },

    addUserInfo: function (req, res, next) {
        logger.info("##Vendor Portal## - Inserting vendor user profile");
        var query = queryFactory.fetchQuery('insertVendorUserProfile');
        var responseArr = new Array();
        let profileData = req.body.profileData;
        var output = {};
        var params = {};

        logger.transport("Req :" + '/vppm/addUserInfo')
        logger.transport("Req Body: " + JSON.stringify(req.body));

        if (_.isEmpty(profileData) || profileData == 'undefined' || profileData == 'null') {
            var err = new error("400", "Bad Request", "Required param profileData cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            logger.transport("Response: " + JSON.stringify(output));
            return res.status(400).json(output);
        }

        if (profileData.VENDOR_ID) {
            profileData.VENDOR_ID += '';
        }
        let { CONTACT_UNID, EMAIL_ADDRESS, FIRST_NAME, LAST_NAME, LAST_UPDATED_BY,
            OPSTRACKER_USERID, PHONE_NUMBER, VENDOR_ID, VENDOR_ROLE, TITLE } = profileData;

        let keys = ['CONTACT_UNID', 'EMAIL_ADDRESS', 'FIRST_NAME', 'LAST_NAME', 'LAST_UPDATED_BY',
            'OPSTRACKER_USERID', 'VENDOR_ID', 'VENDOR_ROLE'];

        [CONTACT_UNID, EMAIL_ADDRESS, FIRST_NAME, LAST_NAME, LAST_UPDATED_BY,
            OPSTRACKER_USERID, VENDOR_ID, VENDOR_ROLE].forEach((i, ind) => {
                if (_.isEmpty(i) || i == 'undefined' || i == 'null') {
                    var err = new error("400", "Bad Request", `Required param ${keys[ind]} cannot be null/undefined`);
                    responseArr.push(err);
                    output.errors = responseArr;
                }
            })

        if (responseArr.length > 0) {
            logger.transport("Response: " + JSON.stringify(output));
            return res.status(400).json(output);
        }
        if ((['2571', '3205', '3221'].includes(VENDOR_ID) && process.env.NODE_ENV == 'staging') || (['2571', '3347', '3522'].includes(VENDOR_ID) && process.env.NODE_ENV == 'production')) {
            var err = new error("400", "Bad Request", `Invalid Vendor Category`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        params = {
            CONTACT_UNID, EMAIL_ADDRESS, FIRST_NAME, LAST_NAME, LAST_UPDATED_BY,
            OPSTRACKER_USERID, PHONE_NUMBER, VENDOR_ID, VENDOR_ROLE , TITLE
        };
        let self = this;

        async.series([
            (callback) => {
                logger.info("Getting vendor company profile of user");
                let vendorQuery = queryFactory.fetchQuery('getToBeLinkedCompanyInfo') + VENDOR_ID + ')';
                let vendorParams = {};

                oraUtil.execute(vendorQuery, vendorParams, function (err, result) {
                    if (err) {
                        logger.debug(" No vendor info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned vendor info for vendor id values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        if (result.length == 0) {
                            let url = config.opsTrackerService.url;
                            logger.info(`${config.opsTrackerService.url}?api_recordtype=c2vzwvendor&api_size=0&api_fields=*&api_where_1[key]=vendor_id&
                            api_where_1[operator]=equals&api_where_1[value]=${VENDOR_ID}`)

                            let args = {
                                parameters: {
                                    'api_recordtype': "c2vzwvendor",
                                    'api_size': 0,
                                    'api_fields': '*',
                                    'api_where_1[key]': 'vendor_id',
                                    'api_where_1[operator]': 'equals',
                                    'api_where_1[value]': VENDOR_ID
                                },
                                headers: {
                                    "Accept": "application/json",
                                    "Authorization": config.app.authHeader,
                                    "Content-Type": "application/json"
                                }
                            };
                            if (config.vendorManagementAPITOIOP == "Y") {
                                url = `${config.iopServiceUrl}/vendor-management/vendors/vendor-info/${VENDOR_ID}`;
                                delete args.headers.Authorization;
                            }
                            logger.info(url)
                            restClient.get(url, args, function (vdrData, vdrResponse) {
                                logger.info("## ADD USER ## =>Successfully Recieved vendor company info from opstracker for venor id: " + VENDOR_ID)
                                if (vdrData && vdrData.data && vdrData.data.listitems && vdrData.data.listitems.length > 0) {
                                    output['cmpny_data'] = vdrData.data.listitems[0];
                                }
                                if (config.vendorManagementAPITOIOP == "Y" && vdrData.data) {
                                    let vendorData = vdrData.data; 
                                    output['cmpny_data']  = {
                                        "is_vendor_trained": vendorData.isVendorTrained ? vendorData.isVendorTrained : null,
                                        "is_isso_reg": vendorData.isIssoReg ? vendorData.isIssoReg : null,
                                        "vendor_id": vendorData.vendorId,
                                        "vendor_name": vendorData.vendorName,
                                        "vendor_sponsor_id": vendorData.vendorSponsorId,
                                        "vendor_sponsor_email": vendorData.vendorSponsorEmail ? vendorData.vendorSponsorEmail : null,
                                        "vendor_category": vendorData.vendorCategory,
                                        "area": vendorData.area,
                                        "vendor_mdg_id": vendorData.mdgId,
                                        "region": vendorData.region,
                                        "service_email": vendorData.serviceEmail,
                                        "phone": vendorData.phone,
                                        "address": vendorData.address,
                                        "city": vendorData.city,
                                        "state": vendorData.state,
                                        "zip": vendorData.zip,
                                        "peoplesoft_id": vendorData.peoplesoftId,
                                        is_disabled: vendorData.isDisabled, meta_createdby : vendorData.createdBy, meta_lastupdateby : vendorData.modifiedBy, can_see_group:vendorData.canSeeGroup, pricing_macro_ant_tow:vendorData.pricingMacroAntTow, mdg_id:vendorData.mdgId
                                    }
                                }
                                callback();
                            });
                        } else {
                            callback();
                        }
                    }
                }, { maxRows: 10000 });
            },
            (callback) => {
                if (output['cmpny_data']) {
                    let [uuid_val, contact, spsr_email] = [(uuid.v1()).toUpperCase(), null, null];
                    let { vendor_id, vendor_name, vendor_category, area, region, peoplesoft_id, service_email, phone, address, city, state, zip, vendor_sponsor_id,
                        is_disabled, meta_createdby, meta_lastupdateby, can_see_group, pricing_macro_ant_tow, mdg_id } = output['cmpny_data'];
                    let is_vendor_disabled = is_disabled == 1 ? 'Y' : 'N', is_group_visibility = can_see_group || 0, is_pricing_matrix = pricing_macro_ant_tow || 0
                    let cmpny_isert_query = queryFactory.fetchQuery("insertVendorCompany");
                    let cpmny_insert_params = { vendor_id, vendor_name, vendor_category, area, region, peoplesoft_id, service_email, address, city, state, zip, vendor_sponsor_id, uuid: uuid_val, contact : phone, spsr_email,
                        meta_createdby, meta_lastupdateby, is_vendor_disabled, is_group_visibility,is_pricing_matrix,mdg_id };
                    oraUtil.execute(cmpny_isert_query, cpmny_insert_params, function (err, result) {
                        if (err) {
                            logger.info(" Cannot insert vendor comapny info ");
                            let err = new error('500', 'Internal Server Error', "Server was not able to insert vendor comapny inforamtion");
                            responseArr.push(err);
                            output.errors = responseArr;
                            callback(err);
                        }
                        else {
                            logger.info("Inserted the company information");
                            callback();
                        }
                    }, { autoCommit: true, rollbackNeeded: true })
                } else {
                    callback();
                }
            },
            (callback) => {
                let userInfoQuery = queryFactory.fetchQuery('getUsersForVendor');
                userInfoQuery = userInfoQuery.split('vendor_id')[0];
                userInfoQuery += ' OPSTRACKER_USERID = :opstrackerUserId or upper(EMAIL_ADDRESS) = upper(:EMAIL_ADDRESS)'; 
                oraUtil.execute(userInfoQuery, { EMAIL_ADDRESS, opstrackerUserId: OPSTRACKER_USERID }, function (userDataErr, result) {
                    if (result.length > 0) {
                        logger.info("Req type: " + "UPDATE");
                        query = queryFactory.fetchQuery('updateVendorUserProfile');
                        query = query.replace('set', `set  CONTACT_UNID=:CONTACT_UNID, EMAIL_ADDRESS =:EMAIL_ADDRESS, FIRST_NAME=:FIRST_NAME, 
                        LAST_NAME=:LAST_NAME, PHONE_NUMBER=:PHONE_NUMBER, VENDOR_ROLE=:VENDOR_ROLE, TITLE=:TITLE,`)
                        params = { IS_ISSO_REG: result[0]['IS_ISSO_REG'], ISSO_USERID: result[0]['ISSO_USERID'], ...params }
                        delete params.VENDOR_ID;
                        callback();
                    }else{
                        callback();
                    }
                })
            },
            (callback)=>{
                oraUtil.execute(query, params, function (err, insertResult) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error inserting vendor user profile");
                        logger.debug("Error in inserting vendor user profile: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        logger.transport("Response: " + JSON.stringify(output));
                        callback(err);
                    } else {
                        logger.info(insertResult)
                        let message = (query.indexOf('insert into') > -1) ? 'Vendor profile created sucessfuully' : 'Vendor profile updated sucessfuully';
                        logger.transport("Response: " + JSON.stringify({ 'result': message }));
                        output = { 'result': message };
                        if (query.indexOf('insert into') > -1) {
                            logger.info("sending mails for created users");
                            req.query.userId = OPSTRACKER_USERID;
                            self.sendUserActivationInvite(req, null, next)
                        }
                        callback();
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            }], (err, result) => {
                if (err) {
                    res.status(500).json(output);
                } else {
                    res.status(200).json(output);
                }
            });
    },

    getUsersForVendor: function (req, res, next) {
        logger.info("##Vendor Portal## - resetting activation email by vendorId");
        var query = queryFactory.fetchQuery('getUsersForVendor');
        var responseArr = new Array();
        let inviteId = '';
        let vendorId = req.query.vendorId;
        var output = {};
        var params = {};
        let keys = {};


        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == 'null') {
            var err = new error("400", "Bad Request", `Required param vendorId cannot be null/undefined`);
            responseArr.push(err);
            output.error = responseArr;
            return res.status(400).json(output);
        } else {
            if (vendorId) {
                keys = { vendorId };
            }
        }

        params = keys;
        let self = this;

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err || rowsAffected == 0) {
                err = new error("500", "Internal Server Error", "Error getting vendor user profile,.");
                logger.debug("Error getting vendor user profile: " + err);
                responseArr.push(err);
                output.error = responseArr;
                return res.status(400).json(output);
            } else {
                res.status(200).json({ users: result });
            }
        });
    },

    sendUserActivationInvite: function (req, res, next) {
        logger.info("##Vendor Portal## - send activation emial by userid");
        var query = queryFactory.fetchQuery('sendUserActivationInvite');
        var responseArr = new Array();
        let inviteId = '';
        let userId = req.query.userId;
        let market = req.query.market;
        let subMarket = req.query.subMarket;
        let sendInviteToAll = req.query.sendInviteToAll || false;
        sendInviteToAll == 'true' ? sendInviteToAll = true : sendInviteToAll = false;
        var output = {};
        var params = {};
        keys = {};

        if (sendInviteToAll && !(_.isEmpty(req.query.vendorId) || req.query.vendorId == 'undefined' || req.query.vendorId == 'null')) {
            query += ' and VENDOR_ID IN (' + req.query.vendorId + ')';
        }

        if (!sendInviteToAll && (_.isEmpty(userId) || userId == 'undefined' || userId == 'null')) {
            var err = new error("400", "Bad Request", `Required param userId cannot be null/undefined`);
            responseArr.push(err);
            output.error = responseArr;
            return res.status(400).json(output);
        } else {
            if (userId && !sendInviteToAll) {
                keys = { userId };
                query += ' and OPSTRACKER_USERID=:userId'
            }
        }
        if (!(_.isEmpty(market) || market == 'undefined' || market == 'null') && sendInviteToAll) {
            keys['market'] = market;
            query += ' and MARKET=:market'
        }

        if (!(_.isEmpty(subMarket) || subMarket == 'undefined' || subMarket == 'null') && sendInviteToAll) {
            keys['subMarket'] = subMarket;
            query += ' and SUB_MARKET=:subMarket'
        }

        params = keys;

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err || result.length == 0) {
                err = new error("500", "Internal Server Error", "Error getting vendor user profile, either invite expired or user not registered.");
                logger.debug("Error getting vendor user profile, either invite expired or user not registered: " + err);
                responseArr.push(err);
                output.error = responseArr;
                return res.status(400).json(output);
            } else {
                let emailsSent = [];
                let bodyContent = `Attention !!! <p> You have Not created your ISSO user account. The current OTP login in Vendor Portal will be disabled on 6/8. You will NOT be able to login Vendor Portal without an ISSO account. Please complete your ISSO registration before 6/8. </p>`

                if (!sendInviteToAll) {
                    bodyContent = 'Welcome to Vendor Portal!. You will be required to register in SSO to create your own user ID and password to login into Vendor Portal. ';
                }
                var userList = []

                for (var i = 0; i < result.length; i++) {
                    if (!result[i]["ISSO_USERID"]) {
                        userList.push(result[i])
                    }

                }


                userList.forEach(user => {

                    let body = {
                        "body": `<p>Dear ${user.FIRST_NAME}, ${user.LAST_NAME}</p>
                                <p>${bodyContent}</p>
                                <p>Please click on the following <a href="${config.PMList.issoInviteLink + user.INVITE_UNID}"> invite link</a> to register in SSO to activate your account in Vendor Portal.</p>`,
                        "recipients": [user.EMAIL_ADDRESS],
                        "from": "Vendor Portal",
                        "sourceName": "Vendor Portal",
                        "transactionId": "Transaction_VP_PMService",
                        "cc": [],
                        "subject": 'Verizon Vendor Portal ISSO Account Activation'
                    }

                    logger.info('Sending email to ' + body.recipients.join(',') + ' for ' + body.subject);
                    if (config.devDistro.emails) {
                        body.recipients = [config.devDistro.emails];
                    }
                    if (process.env.NODE_ENV !== "production") {
                        body.subject = 'NON PROD- ' + body.subject
                    }

                    let url = config.oneNotificationEmail.url;
                    let args = {
                        headers: {
                            "Accept": "application/json",
                            "Content-Type": "application/json",
                            "Authorization": config.oneNotificationEmail.token
                        },
                        data: body
                    };

                    restClient.post(url, args, function (resdata) {
                        let emailsListSent = Object.keys(resdata)
                        emailsSent.push(emailsListSent[0]);
                        logger.info('sent email')
                        logger.info(resdata)
                        let resp = JSON.stringify(resdata);
                        logger.info(" Email sent" + resp);
                        
                        if(res && emailsSent.length == userList.length) { res.status(200).json({ emailsSent }) }
                    }, function (err) {
                        emailsSent.push(err);
                        logger.info('sent email failed', err);
                        logger.info(" Something went wrong while sending status email" + err);
                        if (res && emailsSent.length == userList.length) {
                            res.status(500).json({ emailsSent });
                        }
                    });
                })
            }
        });
    },


    resendUserActivationInvite: function (req, res, next) {
        logger.info("##Vendor Portal## - resending invite email by userid");
        var query = queryFactory.fetchQuery('getUsersForVendor');
        query = query.split('vendor_id')[0];
        query += ' OPSTRACKER_USERID = :userId'; //opstracker user id
        var interval_time = '';
        var date = new Date();
        var flag = 'N';
        var N_date = '';
        let self = this;

        var responseArr = new Array();
        let userId = req.query.userId;
        var output = {};
        var params = {};
        keys = {};

        if (_.isEmpty(userId) || userId == 'undefined' || userId == 'null') {
            var err = new error("400", "Bad Request", `Required param userId cannot be null/undefined`);
            responseArr.push(err);
            output.error = responseArr;
            return res.status(400).json(output);
        } else {
            if (userId) {
                keys = { userId };
            }
        }

        params = keys;
        async.series([
            (callback) => {
                var expquery = queryFactory.fetchQuery('getStartDate');
                paramsvalue = {
                    ATTRIBUTE_NAME: 'REG_INVITE_EXPIRY'
                }
                oraUtil.execute(expquery, paramsvalue, function (err, result, outBinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting the time interval data from VP_DB ");
                        logger.error("Error getting the time interval data: " + err);

                    }
                    else {
                        logger.info("getting Time interval");

                        if (result.length > 0 && result[0]['ATTRIBUTE_VALUE']) {

                            interval_time = result[0]['ATTRIBUTE_VALUE']
                            console.log(interval_time)
                            callback();
                        }
                        else {
                            logger.info("No data found in config VP DB");
                            interval_time = 5;
                            callback();
                        }

                    }
                });
            },
            (callback) => {

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err || result.length == 0) {
                        err = new error("500", "Internal Server Error", "Error getting vendor user profile with the userid.");
                        logger.debug("Error getting vendor user profile with the userid.: " + err);
                        responseArr.push(err);
                        output.error = responseArr;
                        return res.status(400).json(output);
                    } else {
                        logger.info(JSON.stringify(result));
                        if (result[0]['ISSO_USERID']) {
                            flag = 'N';
                            logger.info("Sending USERID info, as user is already registered");
                            let emailsSent = [];
                            let bodyContent = `Your sso user ID for Vendor Portal login is ${result[0]['ISSO_USERID']}. Please go to https://opsportal.verizonwireless.com/sso to login or change password.`

                            let body = {
                                "body": `<p>Hi ${result[0]['FIRST_NAME']}, ${result[0]['LAST_NAME']}</p>
                                        <p>${bodyContent}</p>
                                        <p>Thanks <br/> Verizon NS team </p>`,
                                "recipients": [result[0].EMAIL_ADDRESS],
                                "from": "Vendor Portal",
                                "sourceName": "Vendor Portal",
                                "transactionId": "Transaction_VP_PMService",
                                "cc": [],
                                "subject": 'Verizon Vendor Portal Login'
                            }

                            logger.info('Sending email to ' + body.recipients.join(',') + ' for ' + body.subject);
                            if (config.devDistro.emails) {
                                body.recipients = [config.devDistro.emails];
                            }
                            if (process.env.NODE_ENV !== "production") {
                                body.subject = 'NON PROD- ' + body.subject
                            }

                            let url = config.oneNotificationEmail.url;
                            let args = {
                                headers: {
                                    "Accept": "application/json",
                                    "Content-Type": "application/json",
                                    "Authorization": config.oneNotificationEmail.token
                                },
                                data: body
                            };

                            restClient.post(url, args, function (resdata) {
                                let emailsListSent = Object.keys(resdata)
                                emailsSent.push(emailsListSent[0]);
                                logger.info('sent email')
                                logger.info(resdata);
                                let resp = JSON.stringify(resdata);
                                logger.info(" Email sent" + resp);
                                res.status(200).json({ emailsSent });
                            }, function (err) {
                                emailsSent.push(err);
                                logger.info('sent email failed', err);
                                logger.info(" Something went wrong while sending status email" + err);
                                res.status(500).json({ emailsSent });
                            });
                        } else {
                            logger.info("Sending invite link, as user is not registered");
                            flag = 'Y';
                            var utc_x = new Date(result[0]['INVITE_EXP_TIME']);
                            utc_x = new Date(utc_x.getUTCFullYear(), utc_x.getUTCMonth(), utc_x.getUTCDate(), utc_x.getUTCHours(), utc_x.getUTCMinutes(), utc_x.getUTCSeconds())
                            N_date = new Date(Date.now() + interval_time * 86400000)
                            date = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds())

                            if (utc_x < date) {
                                let updatequery = queryFactory.fetchQuery('updateExpTime');
                                params = {
                                    userId: userId,
                                    INVITE_EXP_TIME: N_date,
                                    LAST_UPDATED_BY: 'SYSTEM_RESET'
                                }
                                console.log(params)
                                oraUtil.execute(updatequery, params, function (err, result, outbinds, rowsAffected) {
                                    if (err) {
                                        err = new error("500", "Internal Server Error", "Error updating vendor user profile");
                                        logger.info("Error in updating vendor user profile: " + err);
                                        responseArr.push(err);
                                        output.Error = responseArr;
                                        return res.status(500).json(output);
                                    } else {
                                        logger.info(`${outbinds}, ${rowsAffected}, ${result}`)
                                        callback();

                                    }
                                }, { autoCommit: false, rollbackNeeded: true });

                            }
                            else {
                                logger.info('No update is require ')
                                callback();
                            }
                        }
                    }
                });
            },
            (callback) => {
                if (flag === 'Y') {
                    logger.info('sending the invitation link as the user is not register')
                    self.sendUserActivationInvite(req, res, next);
                }
                else {
                    logger.info('user already registered so Invitation is not required')
                }
            }
        ])
    },

    resetUserActivationInvite: function (req, res, next) {
        logger.info("##Vendor Portal## - resetting activation email by userid");
        var query = queryFactory.fetchQuery('resetUserActivationInvite');
        var responseArr = new Array();
        let inviteId = '';
        let userId = req.query.userId;
        var output = {};
        var params = {};
        var keys = {};
        var interval_time;


        if (_.isEmpty(userId) || userId == 'undefined' || userId == 'null') {
            var err = new error("400", "Bad Request", `Required param userId cannot be null/undefined`);
            responseArr.push(err);
            output.error = responseArr;
            return res.status(400).json(output);
        } else {
            if (userId) {
                keys = { userId, uuid: uuid.v1() };
            }
        }

        params = keys;
        let self = this;
        async.series([
            (callback) => {
                var expquery = queryFactory.fetchQuery('getStartDate');
                var paramsvalue = {
                    ATTRIBUTE_NAME: 'REG_INVITE_EXPIRY'
                }
                oraUtil.execute(expquery, paramsvalue, function (err, result, outBinds, rowsAffected) {
                    console.log(expquery);
                    console.log(result)
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting the time interval data from VP_DB ");
                        logger.error("Error getting the time interval data: " + err);
                        callback(err);
                    }
                    else {
                        logger.info("getting Time interval");
                        if (result.length > 0 && result[0]['ATTRIBUTE_VALUE']) {
                            interval_time = result[0]['ATTRIBUTE_VALUE']
                            console.log(interval_time)
                            callback();
                        }
                        else {
                            logger.info("No data found in config VP DB");
                            interval_time = 5;
                            callback();
                        }
                    }
                });
            },
            (callback) => {
                query = query.split('5')[0] + `${interval_time}` + query.split('5')[1];
                console.log("query", query);
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err || rowsAffected == 0) {
                        err = new error("500", "Internal Server Error", "Error updating vendor user profile,no user registered with the userid.");
                        logger.debug("Error updating vendor user profile,no user registered with the userid.: " + err);
                        responseArr.push(err);
                        output.error = responseArr;
                        return res.status(400).json(output);
                    } else {
                        logger.info(outbinds, rowsAffected, result);
                        self.sendUserActivationInvite(req, res, next);


                    }
                }, { autoCommit: true, rollbackNeeded: true });
            },
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                res.status(200).json({ output })
            }
        });

    },

    updateUserInfo: function (req, res, next) {
        logger.info("##Vendor Portal## - Updating vendor user profile");
        var query = queryFactory.fetchQuery('updateVendorUserProfile');
        var responseArr = new Array();
        let profileData = req.body.profileData;
        var output = {};
        var params = {};

        if (_.isEmpty(profileData) || profileData == 'undefined' || profileData == 'null') {
            var err = new error("400", "Bad Request", "Required param profileData cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        let { IS_ISSO_REG, ISSO_USERID, LAST_UPDATED_BY, OPSTRACKER_USERID } = profileData;
        let keys = ['IS_ISSO_REG', 'ISSO_USERID', 'LAST_UPDATED_BY', 'OPSTRACKER_USERID'];

        [IS_ISSO_REG, ISSO_USERID, LAST_UPDATED_BY, OPSTRACKER_USERID].forEach((i, ind) => {
            if (_.isEmpty(i) || i == 'undefined' || i == 'null') {
                var err = new error("400", "Bad Request", `Required param ${keys[ind]} cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
            }
        })

        if (responseArr.length > 0 && res) {
            return res.status(400).json(output);
        }

        params = {
            IS_ISSO_REG, ISSO_USERID, LAST_UPDATED_BY, OPSTRACKER_USERID
        };

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error updating vendor user profile");
                logger.debug("Error in updating vendor user profile: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                return res.status(500).json(output);
            } else {
                logger.info(outbinds, rowsAffected, result)
                return res.status(200).json({ 'result': `Vendor profile updated sucessfully for ${rowsAffected} rows` });
            }
        }, { autoCommit: true, rollbackNeeded: true });
    },
    saveFavoriteSubMarket: function (req, res, next) {
        logger.info("##Vendor Portal## - Save favorite sub market")
        let sqlQuery = queryFactory.fetchQuery('saveFavoriteSubMarket');
        let output = {}
        let responseArr = []
        let { FAVORITE_SUBMARKET, LAST_ACCESSED_SUBMARKET, OPSTRACKER_USERID } = req.body.subMarketInfo
        if (_.isEmpty(OPSTRACKER_USERID) || OPSTRACKER_USERID == 'undefined' || OPSTRACKER_USERID == 'null') {
            var err = new error("400", "Bad Request", `Required param OPSTRACKER_USERID cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output)
        }
        let params = { FAVORITE_SUBMARKET, LAST_ACCESSED_SUBMARKET, OPSTRACKER_USERID };
        oraUtil.execute(sqlQuery, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error updating favorite submarket");
                logger.debug("Error in updating favorite submarket: " + err);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(500).json(output);
            } else {
                logger.info("Favorite submarket response = ", outbinds, rowsAffected, result)
                return res.status(200).json({ 'saveFavoriteSubMarket': "Sub Market updated successfully" });
            }
        }, { autoCommit: true, rollbackNeeded: true });
    },
    updateUserStatus: function (req, res, next) {
        logger.info("##Vendor Portal## - Set user status to active")
        let updateQuery = queryFactory.fetchQuery('updateUserStatus');
        let output = {}
        let responseArr = []
        let { opstrackerUserId, updatedBy } = req.body
        if (_.isEmpty(opstrackerUserId) || opstrackerUserId == 'undefined' || opstrackerUserId == 'null' || opstrackerUserId.length == 0) {
            let err = new error("400", "Bad Request", `Required param opstrackerUserId cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output)
        }
        let params = []
        opstrackerUserId.forEach(i => params.push({ OPSTRACKER_USERID: i,LAST_UPDATED_BY : updatedBy }))
        var options = {
            autoCommit: true,
            batchErros: true,
            bindDefs: {
                OPSTRACKER_USERID: { type: oracledb.STRING, maxSize: 128 },
                LAST_UPDATED_BY : { type: oracledb.STRING, maxSize : 128}
            }
        }
        oraUtil.executeMany(updateQuery, params, options, function (err, updateResult) {
            if (err) {
                logger.info("Error in updating user status: " + err);
                err = new error("500", "Internal Server Error", "Error updating user status"); resArray.push(err);
                output.errors = resArray;
                return res.status(500).json(output);
            } else {
                logger.info("Rows affected" + updateResult.rowsAffected)
                return res.status(200).json({ 'message': "User status updated successfully" });
            }
        });
    },
    getUserInfo: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting vendor user profile by invite id");
        var query = queryFactory.fetchQuery('getUserInfo');
        var responseArr = new Array();
        let inviteId = req.query.inviteId;
        let userId = req.query.userId; //ISSO_USERID
        let emailId = req.query.emailId || '';
        var output = {};
        var params = {};
        keys = { userId, inviteId, emailId }

        Object.keys(keys).forEach(i => {
            if (_.isEmpty(keys[i]) || keys[i] == 'undefined' || keys[i] == 'null') {
                keys[i] = '';
                var err = new error("400", "Bad Request", `Required param ${i} cannot be null/undefined`);
                responseArr.push(err);
                output.error = responseArr;
            }
        });

        if (inviteId) {
            if (userId || emailId) {
                logger.info("Invalid params passed");
                responseArr.push(new error("400", "Bad Request", `Either userid or inviteId must be passed.Muti params not supported`));
                output.error = responseArr
                return res.status(400).json(output);
            } else {
                output.error = [];
                responseArr = [];
                query = query.replace('a.USER_UUID=b.USER_UUID', `a.USER_UUID=b.USER_UUID  and a.IS_ISSO_REG='N' and b.INVITE_EXP_TIME> SYSTIMESTAMP`);
            }
        } else {
            if (userId || emailId) {
                logger.info("Valid params passed");
                output.error = [];
                responseArr = [];
            } else {
                logger.info("Invalid params passed");
                responseArr.push(new error("400", "Bad Request", `Either userid or inviteId must be passed.Muti params not supported`));
                output.error = responseArr
                return res.status(400).json(output);
            }
        }

        /*if ((responseArr.length > 1 && (!inviteId)) || (responseArr.length == 0)) {
            logger.info("Invalid params passed");
            responseArr.length == 0 ? responseArr.push(new error("400", "Bad Request", `Either userid or inviteId must be passed.Muti params not supported`)) : null;
            output.error = responseArr
            return res.status(400).json(output);
        } else {
            logger.info("Valid params passed");
            output.error = [];
            responseArr = [];
            keys['isIssoReg'] = inviteId ? 'N' : 'Y'
            if (inviteId) {
                query += ' and b.INVITE_EXP_TIME> SYSTIMESTAMP';
            }
        }*/
        async.series([
        (callback) => {
        params = keys;
        let self = this;

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err || result.length == 0) {
                if(result.length == 0){
                  callback();
                }else{
                    err = new error("500", "Internal Server Error", "Error getting vendor user profile, either invite expired or user not registered.");
                    logger.debug("Error getting vendor user profile, either invite expired or user not registered: " + err);
                    responseArr.push(err);
                    output.error = responseArr;
                    return res.status(400).json(output);
                }
            } else {
                logger.info(outbinds, rowsAffected, result);

                if (result.length > 0) {
                    let isso_user_id = result[0]['ISSO_USERID'];

                    if (isso_user_id) {
                        return res.status(200).json({ 'userinfo': result[0] });
                    } else {
                        let { IS_ISSO_REG, ISSO_USERID, LAST_UPDATED_BY, OPSTRACKER_USERID } = result[0];
                        req.body = {
                            'profileData': { IS_ISSO_REG: 'Y', ISSO_USERID: userId, LAST_UPDATED_BY: 'SYSTEM', OPSTRACKER_USERID }
                        }
                        res.status(200).json({ 'userinfo': { ...result[0], ISSO_USERID: userId } });
                        // self.updateUserInfo(req, null, next);
                    }

                } else {
                    callback();
                    // return res.status(200).json({ 'userinfo': {} });
                }
            }
        });
    },
    (callback) => {
        let query2 = queryFactory.fetchQuery('getWNOUsersInfo');
        oraUtil.execute(query2, {emailId}, function (err, result, outbinds, rowsAffected) {
            if (err || result.length == 0) {
                err = new error("500", "Internal Server Error", "Error getting vendor user profile, either invite expired or user not registered.");
                logger.debug("Error getting vendor user profile, either invite expired or user not registered: " + err);
                responseArr.push(err);
                output.error = responseArr;
                return res.status(400).json(output);
            } else {
                logger.info(outbinds, rowsAffected, result);
                 res.status(200).json({ 'userinfo': { ...result[0], WNO_USER: "Y" } });
            }
        });
    }
 ])
    },

    getFixedPriceMatrixList: function (req, res, next) {
        logger.debug("## VP ## => Getting Fixed price Mtrix list from SubMarket :");
        let authHeader = config.app.authHeader;
        let output = {};
        let resArray = new Array();

        let { market, submarket, national, listname, worktype, costtype, sitetype, fixed, nonfixed, zipcode, matrix, nonmatrix, matrixeligible } = req.query;
        if (_.isEmpty(market) || market == 'undefined' || market == null) {
            var err = new error("400", "Bad Request", "market cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == null) {
            var err = new error("400", "Bad Request", "submarket cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(national) || national == 'undefined' || national == null) {
            var err = new error("400", "Bad Request", "national cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(worktype) || worktype == 'undefined' || worktype == null) {
            var err = new error("400", "Bad Request", "worktype cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(costtype) || costtype == 'undefined' || costtype == null) {
            var err = new error("400", "Bad Request", "costtype cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(sitetype) || sitetype == 'undefined' || sitetype == null) {
            var err = new error("400", "Bad Request", "sitetype cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(fixed) || fixed == 'undefined' || fixed == null) {
            var err = new error("400", "Bad Request", "fixed cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(nonfixed) || nonfixed == 'undefined' || nonfixed == null) {
            var err = new error("400", "Bad Request", "nonfixed cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(zipcode) || zipcode == 'undefined' || zipcode == null) {
            zipcode = "";
        }
        if (_.isEmpty(matrix) || matrix == 'undefined' || matrix == null) {
            var err = new error("400", "Bad Request", "matrix cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(nonmatrix) || nonmatrix == 'undefined' || nonmatrix == null) {
            var err = new error("400", "Bad Request", "nonmatrix cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(matrixeligible) || matrixeligible == 'undefined' || matrixeligible == null) {
            var err = new error("400", "Bad Request", "matrixeligible cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        listname = listname ? listname : ""
        var url = "";
        if(routeToIop == "Y"){
            market = encodeURIComponent(market);
            submarket = encodeURIComponent(submarket);
            worktype = encodeURIComponent(worktype);
          url = `${config.iopServiceUrl}/vwrs/catalog/market/${market}/submarket/${submarket}/worktype/${worktype}?national=${national}&listname=${listname}&worktype=${worktype}&costtype=${costtype}&sitetype=${sitetype}&fixed=${fixed}&nonfixed=${nonfixed}&zipcode=${zipcode}&matrix=${matrix}&nonmatrix=${nonmatrix}&matrixeligible=${matrixeligible}`;
        }else{
          url = config.opsTrackerService.url;
        }
      
        var args = {
            parameters: routeToIop == "Y" ? {} : {
                api_recordtype: "custom_vwrscatalog",
                market, submarket, national, worktype, costtype, sitetype, fixed, nonfixed, zipcode, matrix, nonmatrix, matrixeligible
            },
            headers: {
                "Accept": "application/json",
                "Authorization": authHeader,
                "Content-Type": "application/json",
                "IOPUSERID" : req.headers.iopuserid
            }
        };

        if (listname) {
            args.parameters['listname'] = listname
        }

        restClient.get(url, args, function (data, response) {
            logger.debug("## VP ## => Data Retrived :");
            if (data && data.data && data.data.listitems && data.data.listcount > 0) {
                logger.debug(`## VP ## => Received ${data.data.listcount} fixed matrix items from Markets and SubMarket :`);
                let fixedPriceMatrixData = data.data.listitems;
                if (["production", "staging"].indexOf(process.env.NODE_ENV) === -1 && matrixeligible == 1)
                    fixedPriceMatrixData = fixedPriceMatrixData.map(i => (i.price_per_unit && i.price_per_unit != ".00" ? { ...i, price_per_unit: "100.00" } : i));
                return res.status(200).json({ fixedPriceMatrixData });
            } else {
                logger.debug("## VP ## => No data found for the market, submarket,national,listname,worktype,costtype,sitetype,fixed,nonfixed,zipcode ");
                let err = new error('500', 'Internal Server Error', "Server has returned empty pricing List");
                resArray.push(err);
                output.errors = resArray;
                res.status(500).json({ output });
            }
        }, function (err) {
            logger.debug("## VP ## => Something went wrong while fetching the fixed pricing matrix data ");
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the fixed pricing matrix data");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json({ output });
        });
    },

    getExistingWorkOrder: function (req, res, next) {
        logger.debug("## VP ## => Getting WO details by unid :");
        let authHeader = config.app.authHeader;
        let output = {};
        let resArray = new Array();

        let { unid } = req.query;
        if (_.isEmpty(unid) || unid == 'undefined' || unid == null) {
            var err = new error("400", "Bad Request", "unid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        var url = "";
        if(routeToIop == "Y"){
            url = `${config.iopServiceUrl}/vwrs/${unid}`;
        }else{
           url = config.opsTrackerService.recordurl;
        }
        var args = {
                parameters: {
                    recordtype: "C2VendorWorkOrder",
                    meta_universalid: unid,
                    retrieveformat: 'simple',
                    blankdefaultdates: true,
                    splimv: true, retrieve: '*'
                },
                headers: {
                    "Accept": "application/json",
                    "Authorization": authHeader,
                    "Content-Type": "application/json",
                    "IOPUSERID": req.headers.iopuserid
                }
            };

        restClient.get(url, args, function (data, response) {
            logger.debug("## VP ## => Data Retrived :");

            if (data && data.fields) {
                logger.debug(`## VP ## => Received WO info of unid : ${unid}`);
                let woInfo = JSON.parse(JSON.stringify(data.fields));
                let respObj = {};
                Object.keys(woInfo).forEach(key => {
                    let tempVal = {};
                    if (key.indexOf('cfd_lineitem_') > -1) {
                        tempVal['name'] = key;
                        tempVal['value'] = woInfo[key];
                        respObj['cfd_lineitems'] ? respObj['cfd_lineitems'].push(tempVal) : respObj['cfd_lineitems'] = [tempVal];
                    }
                    if (key.indexOf('cfd_quote_') > -1) {
                        tempVal['name'] = key;
                        tempVal['value'] = woInfo[key]
                        respObj['cfd_quotes'] ? respObj['cfd_quotes'].push(tempVal) : respObj['cfd_quotes'] = [tempVal];
                    }
                    if (key.indexOf('cfd_workorder_quote_') > -1) {
                        tempVal['name'] = key;
                        tempVal['value'] = woInfo[key]
                        respObj['cfd_workorder_quotes'] ? respObj['cfd_workorder_quotes'].push(tempVal) : respObj['cfd_workorder_quotes'] = [tempVal];
                    }
                    if (Object.keys(tempVal).length == 0) {
                        respObj[key] = woInfo[key]
                    }
                })
                return res.status(200).json({ 'woInfo': respObj });
            } else {
                logger.debug("## VP ## => No data found for the unid ");
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                resArray.push(err);
                resArray.push(data);
                output.errors = resArray;
                res.status(404).json({ output });
            }
        }, function (err) {
            logger.debug("## VP ## => Something went wrong while fetching WO data ");
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the WO data");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json({ output });
        });
    },

    updateWorkorderQuote: function (req, res, next) {
        logger.debug("## VP ## => update WO details by quote unid :");
        let authHeader = config.app.authHeader;
        let output = {};
        let resArray = new Array();

        let unid = req.query.quote_unid;
        let action = req.query.quote_action;
        let quoteBody = req.body.updateReqBody

        if (_.isEmpty(unid) || unid == 'undefined' || unid == null) {
            var err = new error("400", "Bad Request", "unid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        if (_.isEmpty(action) || action == 'undefined' || action == null) {
            var err = new error("400", "Bad Request", "action cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        var url = "";
        if(routeToIop == 'Y'){
             url = `${config.iopServiceUrl}/vwrs/quote/${unid}`;
        }else{
             url = config.opsTrackerService.recordurl.split('rest')[0] + 'vzw/updateworkorderquote.php';
        }
        var args = {
            data: quoteBody,
            parameters: {
                quoteaction: action,
                quoteunid: unid,
                callingSystem: 'VP'
            },
            headers: {
                "Accept": "application/json",
                "Authorization": authHeader,
                "Content-Type": "application/json",
                "IOPUSERID": req.headers.iopuserid
            }
        };

        logger.info(JSON.stringify(url), JSON.stringify(args))

        restClient.put(url, args, function (data, response) {
            logger.debug("## VP ## => Updating Quote info :");
         
            if (data && data.fields) {
                logger.debug(`## VP ## => Updated WO info of unid : ${unid}`);
                let woInfo = JSON.parse(JSON.stringify(data.fields));
                return res.status(200).json({ woInfo });
            } else {
                logger.debug("## VP ## => Error updating quote info for the unid ");
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                resArray.push(err);
                resArray.push(data);
                output.errors = resArray;
                res.status(404).json({ output });
            }
        }, function (err) {
            logger.debug("## VP ## => Something went wrong while updating WO quote data ");
            let err1 = new error("500", "Internal server error", "Internal server error occured while ipdating the WO quote data");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json({ output });
        });
    },

    getConfigRefData: function (req, res, next) {
        logger.info("## VP ## => Getting Config ref data :");
        var query = queryFactory.fetchQuery('getConfigRefData');
        let vendorId=req.query.vendorId;
        let output = {};
        let params = {};
        let resArray = new Array();
        let data = {}
        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == null) {
            var err = new error("400", "Bad Request", "vendorId cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        async.parallel([
            (callback) => {
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err || result.length == 0) {
                        err = new error("500", "Internal Server Error", "Error while getting config data");
                        logger.info("Error while getting config data: " + err);
                        resArray.push(err);
                        output.error = resArray;
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        data['configData'] = result.length > 0 ? result : []
                        callback();
                    }
                });
            },
            (callback) => {
                let query2 = queryFactory.fetchQuery('getMarketRefData');
                oraUtil.execute(query2, params, function (err, result, outbinds, rowsAffected) {
                    if (err || result.length == 0) {
                        err = new error("500", "Internal Server Error", "Error while getting market ref data");
                        logger.info("Error while getting market ref data: " + err);
                        resArray.push(err);
                        output.error = resArray;
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        data['submarketData'] = result.length > 0 ? result.map(b => b.SUB_MARKET) : []
                        callback();
                    }
                });
            },
            (callback) =>{
                let query3=queryFactory.fetchQuery('getCountGeneratorVendor');
                let params={vendorId, year: new Date().getFullYear()};
                oraUtil.execute(query3, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error while getting count for vendor generator");
                        logger.info("Error while getting count for vendor generator: " + err);
                        resArray.push(err);
                        output.error = resArray;
                        callback(err);
                    } else {
                        logger.info( result)
                        data['isGeneratorVendor']=result.length>0 && result[0].COUNT>0?'YES':'NO';
                        callback();
                    }
                });
            },
            (callback) =>{
                let query3=queryFactory.fetchQuery('getOswClosureCodes');
                oraUtil.execute(query3, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error while getting closure codes");
                        logger.info("Error while getting closure codes: " + err);
                        resArray.push(err);
                        output.error = resArray;
                        callback(err);
                    } else {
                        logger.info(result)
                        data['oswClosureCodes']=result
                        callback();
                    }
                });
            }
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                let invoiceOosNA = config.sendOosEmailNA || 'N'
                let invoiceOosVendor = config.sendOosEmailVendor || 'N'
                return res.status(200).json({ configData: data.configData, submarketData: data.submarketData,isGeneratorVendor:data.isGeneratorVendor, oswClosureCodes:data.oswClosureCodes, invoiceOosNA, invoiceOosVendor })
            }
        });

    },

    getFaultCodes: function (req, res, next) {
        logger.debug("## VP ## => Getting fault code ref data :");
        var query = queryFactory.fetchQuery('getOswClosureCodes');
        let output = {};
        let params = {};
        let resArray = new Array();
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err || result.length == 0) {
                err = new error("500", "Internal Server Error", "Error while getting market ref data");
                logger.debug("Error while getting market data: " + err);
                resArray.push(err);
                output.error = resArray;
                return res.status(500).json(output);
            } else {
                logger.info(outbinds, rowsAffected, result)
                let osw_closure_codes_obj = {}
                result.forEach(element => {
                    if(osw_closure_codes_obj[element['ATTRIBUTE_NAME']]){
                      osw_closure_codes_obj[element['ATTRIBUTE_NAME']].push(element['ATTRIBUTE_VALUE']);
                    }else{
                      osw_closure_codes_obj[element['ATTRIBUTE_NAME']] = [element['ATTRIBUTE_VALUE']];
                    }
                  });
                return res.status(200).json({ 'data': osw_closure_codes_obj });
            }
        });
    },

    getMarketRefData: function (req, res, next) {
        logger.debug("## VP ## => Getting Market ref data :");
        var query = queryFactory.fetchQuery('getMarketRefData');
        let output = {};
        let params = {};
        let resArray = new Array();
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err || result.length == 0) {
                err = new error("500", "Internal Server Error", "Error while getting market ref data");
                logger.debug("Error while getting market data: " + err);
                resArray.push(err);
                output.error = resArray;
                return res.status(500).json(output);
            } else {
                logger.info(outbinds, rowsAffected, result)
                return res.status(200).json({ 'marketRefData': result.length > 0 ? result : {} });
            }
        });
    },


    getSnapProjects: function (req, res, next) {
        logger.debug("## VP ## => Getting Snap projects list from Market, SubMarket :");
        let output = {};
        let resArray = new Array();

        let { market, submarket } = req.query;

        if (_.isEmpty(market) || market == 'undefined' || market == null) {
            var err = new error("400", "Bad Request", "market cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == null) {
            var err = new error("400", "Bad Request", "submarket cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        var url = config.iopProjectServiceUrl + `/siteintegration/snap/projects?market=${market}&submarket=${submarket}`;
        var args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };

        async.parallel([(callback) => {
            logger.info("Getting snap project info from submarket, market");

            restClient.get(url, args, function (data, response) {
                logger.info("## VP ## => Snap project Data Retrived :");
                if (data && data.projects && data.projects.length > 0) {
                    logger.info(`## VP ## => Received ${data.projects.length} projects items from Markets and SubMarket : `);

                    let projmapper = {};
                    output['projects'] = data.projects.filter(i => {
                        let isDuplicateProject = false;
                        projmapper[i.proj_number] ? isDuplicateProject = true : projmapper[i.proj_number] = i;
                        return (['PENDING', 'ACTIVE'].includes(i.project_status.toUpperCase()) && !isDuplicateProject)
                    });
                    callback();
                } else {
                    logger.info("## VP ## => No data found for the market, submarket ");
                    let err = new error('500', 'Internal Server Error', "Server has returned zero projects");
                    resArray.push(err);
                    output.errors = resArray;
                    callback(err);
                }
            }, function (err) {
                logger.info("## VP ## => Something went wrong while fetching the snap project data ");
                let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the snap project matrix data");
                resArray.push(err1);
                output.errors = resArray;
                callback(err1);
            });
        }/*,
        (callback) => {
            let siteUrl = config.iopServiceUrl + `/site/submarket/${submarket}/planner`;
            logger.info("Getting site info from submarket : "+ siteUrl);

            restClient.get(siteUrl, args, function (data, response) {
                logger.info("## VP ## => site info from submarket Retrived :");
                if (data && data.sites ) {
                    logger.info(`## VP ## => Received ${data.sites.length} sites items from  SubMarket :`);
                    output['sites'] = data.sites;
                    callback();
                } else {
                    logger.info("## VP ## => No data found for the submarket ");
                    let err = new error('500', 'Internal Server Error', "Server has returned zero sites info");
                    resArray.push(err);
                    output.errors = resArray;
                    callback(err);
                }
            }, function (err) {
                logger.info("## VP ## => Something went wrong while fetching the site data ");
                let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the site data");
                resArray.push(err1);
                output.errors = resArray;
                callback(err1);
            });
        }*/
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                return res.status(200).json({ output })
            }
        });
    },
    getDisasterSites: function (req, res, next) {
        logger.debug("## OC ==> getting disaster events list");
        let unid = req.query.unid || null;
        let output = {};
        let resArray = new Array();

        if (_.isEmpty(unid) || unid == 'undefined' || unid == null) {
            var err = new error("400", "Bad Request", "Site unid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let event = []
        async.series([
            (callback) => {
                var query = queryFactory.fetchQuery('getConfigRefData');
                query += ` and ATTRIBUTE_CATEGORY = 'DISASTER_EVENTS'`;
                let params = {};
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err || result.length == 0) {
                        logger.info("Error getting the data");
                        let err = new error('500', 'Internal Server Error', "Server was not able to get values from VP DB");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    } else {
                        event = result[0].ATTRIBUTE_VALUE.toLowerCase().trim().split(",")
                        callback();
                    }
                });
            },
            (callback) => {
                var url = config.opsTrackerService.siteHazardUrl + `/vendor/vwo/fetchEventsBySiteUnid?siteUnid=${unid}`
                var args = {
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json"
                    }
                };
                restClient.get(url, args, function (data, response) {
                    logger.debug("## OC ## ==> Disaster events retrieved");
                    if (data && data.data) {
                        if (data.data.length > 0) {
                            if (event.length > 0) {
                                let events = data.data.filter(e => event.includes(e.eventType.toLowerCase()))
                                return res.status(200).json({ data: events });
                            }
                        } else {
                            return res.status(200).json({ data: data.data });
                        }
                    } else {
                        logger.debug("## OC ## => Error while getting disaster events data ");
                        let err = new error('500', 'Internal Server Error', "Server Error while getting disaster events data");
                        resArray.push(err);
                        output.errors = resArray;
                        res.status(500).json(output);
                    }
                    // callback()
                }, function (err) {
                    logger.debug("## Opstracker ## => Something went wrong while getting disaster events data ");
                    let err1 = new error("500", "Internal server error", "Internal server Error while getting disaster events data");
                    resArray.push(err1);
                    output.errors = resArray;
                    // res.status(500).json(output);
                    callback(err1)
                });
            }], function (err, result) {
                if (err) {
                    logger.error(err);
                    res.status(500).json({ output });
                } 
            });
    },
    getProjectsInfo: function (req, res, next) {
        logger.debug("## VP ## => Getting Snap/C-band projects list from Market, SubMarket :");
        let output = {};
        let resArray = new Array();
        let cband = [];
        let vran = [];
        let _5gr = [];
        let cache = []
        let { market, submarket } = req.query;

        if (_.isEmpty(market) || market == 'undefined' || market == null) {
            var err = new error("400", "Bad Request", "market cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == null) {
            var err = new error("400", "Bad Request", "submarket cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        var url = config.iopProjectServiceUrl + `/siteintegration/vp/projects?market=${market}&submarket=${submarket}&type=`;
        var args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info("url-------",url)
        async.parallel([
            (callback) => {
                logger.info("Getting snap/c-band project info from submarket, market");
                restClient.get(url + 'vran', args, function (data, response) {
                    logger.info("## VP ## => vran proj Data Retrived :");

                    if (data && data.projects && data.projects.length >= 0) {
                        logger.info(`## VP ## => Received ${data.projects.length} vran projects from Markets and SubMarket :`);
                        vran = data.projects.filter(i => i.project_status != 'Cancelled');

                        callback();
                    } else {
                        // logger.info("## VP ## => No project data found for the market, submarket ");
                        // let err = new error('500', 'Internal Server Error', "Server has returned zero projects");
                        // resArray.push(err);
                        // output.errors = resArray;
                        // callback(err);

                        callback();

                    }
                }, function (err) {
                    logger.info("## VP ## => Something went wrong while fetching the projects data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the projects data");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1);
                });
            },
            (callback) => {
                logger.info("Getting snap/c-band project info from submarket, market");
                restClient.get(url + 'c_band', args, function (data, response) {
                    logger.info("## VP ## => c band proj Data Retrived :");

                    if (data && data.projects && data.projects.length >= 0) {
                        logger.info(`## VP ## => Received ${data.projects.length} c_band projects from Markets and SubMarket :`);
                        cband = data.projects.filter(i => i.project_status != 'Cancelled');

                        callback();
                    } else {
                        // logger.info("## VP ## => No project data found for the market, submarket ");
                        // let err = new error('500', 'Internal Server Error', "Server has returned zero projects");
                        // resArray.push(err);
                        // output.errors = resArray;
                        // callback(err);

                        callback();

                    }
                }, function (err) {
                    logger.info("## VP ## => Something went wrong while fetching the projects data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the projects data");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1);
                });
            },
            (callback) => {
                restClient.get(url + 'snap', args, function (data, response) {
                    logger.info("## VP ## => snap proj Data Retrived :");
                    output['snap'] = [];

                    if (data && data.projects && data.projects.length >= 0) {
                        logger.info(`## VP ## => Received ${data.projects.length} snap projects from Markets and SubMarket :`);
                        let projmapper = {};
                        output['snap'] = data.projects.filter(i => {
                            let isDuplicateProject = false;
                            projmapper[i.proj_number] ? isDuplicateProject = true : projmapper[i.proj_number] = i;
                            return (['PENDING', 'ACTIVE'].includes(i.project_status.toUpperCase()) && !isDuplicateProject)
                        });

                        callback();
                    } else {
                        output['snap'] = [];
                        callback();
                    }
                }, function (err) {
                    logger.info("## VP ## => Something went wrong while fetching the projects data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the snap projects data");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1);
                });
            },
            (callback) => {
                logger.info("Getting 5gr project info from submarket, market");
                restClient.get(url + '5gr', args, function (data, response) {
                    logger.info("## 5G ## => 5G proj Data Retrived :");

                    if (data && data.projects && data.projects.length >= 0) {
                        logger.info(`## VP ## => Received ${data.projects.length} 5gr projects from Markets and SubMarket :`);
                        _5gr = data.projects.filter(i => i.project_status != 'Cancelled');


                        callback();
                    } else {
                        callback();

                    }
                }, function (err) {
                    logger.info("## VP ## => Something went wrong while fetching the projects data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the projects data");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1);
                });
            },
            (callback) => {
                var query = queryFactory.fetchQuery('getProjectDetails');
                params = { market, submarket }
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting Projects based on market and submarket");
                        logger.debug("Error getting Projects based on market and submarket " + err);
                        resArray.push(err);
                        output.errors = resArray;
                        logger.transport("Response: " + JSON.stringify(output));
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result);

                        if (result.length > 0) {

                            cache = result
                            callback();
                        } else {
                            callback();
                        }
                    }
                });
            },
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {

                let combine = [...cband, ...vran]
                let projmapper = {};
                output['c_band'] = combine.filter(i => {
                    let isDuplicateProject = false;
                    projmapper[i.proj_number] ? isDuplicateProject = true : projmapper[i.proj_number] = i;
                    return ((i.project_status) && !isDuplicateProject)
                });
                output['5gr'] = _5gr
                let allProjs = [..._5gr, ...output.snap, ...output.c_band]

                let cacheArr = cache.filter(p => {
                    return allProjs.filter(i => p.proj_number == i.proj_number).length === 0
                })
                output['cache'] = cacheArr.map(i => ({
                    ...i,
                    project_initiative: i.project_initiative ? i.project_initiative : "Project",
                }))
                return res.status(200).json({ output })
            }
        });
    },

    saveDeviceToEnodeB: function (req, res, next) {
        logger.info("## VP ## => C-band assign device to sector/enodeb :");
        let body = req.body || null;
        let output = {};
        let resArray = new Array();
        let updateItems = [];
        let addItems = [];

        if (_.isEmpty(body) || body == 'undefined' || body == 'null' || (body && body.data && body.data.length == 0)) {
            logger.debug("## IOP ## => Required request body cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required request body cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        async.series([
            (callback) => {
                let iopBody = body.data.map(i => {
                    return {
                        "sector_id": i.SECTOR_ID || null,
                        "enodeb_id": i.ENODEB_ID || null,
                        "serial_num": i.SERIAL_NUMBER || null,
                        "proj_number": i.PROJECT_NUMBER || null,
                        "user_id": i.USER_ID || null,
                        "comments": i.COMMENTS || null,
                        "vendor_id": i.VENDOR_ID || null,
                        "vendor_name": i.VENDOR_NAME || null,
                    }
                });

                var url = config.iopProjectServiceUrl + '/siteintegration/project/sector/device';
                var args = {
                    data: { 'scanned_devices': iopBody },
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## VP ## => URL :", url);
                logger.info(JSON.stringify(args));
                restClient.post(url, args, function (data, response) {
                    logger.info("## VP ## => Data inserted :");
                    output['iop_data'] = data;
                    callback();
                }, function (err) {
                    logger.debug("## VP ## => Something went wrong while inserting the data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while inserting the data");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1);
                });
            },
            (callback) => {
                let query = queryFactory.fetchQuery('getprojectBuildInfo');
                query += ` and site_unid='${body.data[0].SITE_UNID}'`;

                oraUtil.execute(query, { project_num: body.data[0].PROJECT_NUMBER }, function (err, result) {
                    if (err) {
                        logger.info("Error getting the data from VP DB ");
                        let err = new error('500', 'Internal Server Error', "Server was not able to get values from VP DB");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                    else {
                        logger.info("Succesfully retrived data in the table for project and site unid " + result.length);
                        if (result.length > 0) {
                            let sectorIdMap = {};
                            updateItems = [];

                            result.forEach(i => {
                                sectorIdMap[i.SECTOR_ID] = i.SERIAL_NUMBER;
                            })

                            body.data.forEach(i => {
                                if (sectorIdMap[i.SECTOR_ID]) {
                                    if (sectorIdMap[i.SECTOR_ID] != i.SERIAL_NUMBER) {
                                        updateItems.push(i);
                                    }
                                } else {
                                    addItems.push(i);
                                }
                            })
                        } else {
                            addItems = body.data;
                        }
                        callback();
                    }
                });
            },
            (callback) => {
                if (addItems.length > 0) {
                    let query = queryFactory.fetchQuery('saveprojectBuildInfo');

                    addItems.forEach((i, idx) => {
                        i.SOURCE = i.SOURCE || '';
                        let valuesQuery = `select '${i.SITE_UNID}' "SITE_UNID",'${i.SITE_ID}' "SITE_ID",'${i.SITE_NAME}' "SITE_NAME",'${i.PROJECT_NUMBER}' "PROJECT_NUMBER",'${i.PROJECT_TYPE}' "PROJECT_TYPE",'${i.PROJECT_STATUS}' "PROJECT_STATUS",
                     '${i.PS_LOCATION_ID}' "PS_LOCATION_ID",'${i.SECTOR_ID}' "SECTOR_ID",'${i.ENODEB_ID}' "ENODEB_ID",'${i.SERIAL_NUMBER}' "SERIAL_NUMBER",'${i.USER_ID}' "USER_ID",'${i.COMMENTS}' "COMMENTS",'${i.VENDOR_ID}','${i.VENDOR_NAME}' "VENDOR_NAME",
                     '${i.LAST_UPDATED_BY}' "LAST_UPDATED_BY",systimestamp "LAST_UPDATED_DATE", '${i.SOURCE}'  from dual`;

                        query += valuesQuery;
                        idx == addItems.length - 1 ? query += ')' : query += ' union all '
                    });

                    oraUtil.execute(query, {}, function (err, result) {
                        if (err) {
                            logger.info("Error inserting the data ");
                            let err = new error('500', 'Internal Server Error', "Server was not able to insert values");
                            resArray.push(err);
                            output.errors = resArray;
                            callback(err);
                        }
                        else {
                            logger.debug("Succesfully inserted data in the table ");
                            output['vp_insert_data'] = 'Success'
                            callback();
                        }
                    }, { autoCommit: true, rollbackNeeded: true });
                } else {
                    output['vp_insert_data'] = null;
                    callback();
                }
            },
            (callback) => {
                output['vp_update_data'] = [];
                if (updateItems.length > 0) {
                    let query = queryFactory.fetchQuery('updateprojectBuildInfo');

                    updateItems.forEach((i, idx) => {
                        i.SOURCE = i.SOURCE || '';
                        oraUtil.execute(query, { SITE_UNID: i.SITE_UNID, PROJECT_NUMBER: i.PROJECT_NUMBER, LAST_UPDATED_BY: i.LAST_UPDATED_BY, SOURCE: i.SOURCE, SECTOR_ID: i.SECTOR_ID, SERIAL_NUMBER: i.SERIAL_NUMBER }, function (err, result) {
                            if (err) {
                                logger.info("Error updating the data ");
                                let err = new error('500', 'Internal Server Error', "Server was not able to update values");
                                resArray.push(err);
                                output.errors = resArray;
                            }
                            else {
                                logger.info("Succesfully update data in the table for serial: " + i.SERIAL_NUMBER + " to SECTOR : " + i.SECTOR_ID);
                                output['vp_update_data'].push({ 'SERIAL': i.SERIAL_NUMBER, 'STATUS': 'Success' })
                            }

                            if (idx == updateItems.length - 1) {
                                callback();
                            }
                        }, { rollbackNeeded: true });
                    });
                } else {
                    callback();
                }
            }
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                return res.status(200).json({ output })
            }
        });
    },

    getProjectInfoByProjNum: function (req, res, next) {
        logger.debug("## VP ## => Getting project serial,sector info :");
        let output = {};
        let resArray = new Array();

        let { project_num } = req.query;

        if (_.isEmpty(project_num) || project_num == 'undefined' || project_num == null) {
            var err = new error("400", "Bad Request", "market cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        async.parallel([
            (callback) => {
                var url = config.iopProjectServiceUrl + `/siteintegration/project/${project_num}/details`;
                var args = {
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## VP ## => URL :", url);
                restClient.get(url, args, function (data, response) {
                    logger.info("## VP ## => Data retrieved from IOP :");
                    if ('project_details' in data) {
                        output['iop_data'] = data;
                    } else {
                        output['iop_data'] = {};
                    }
                    callback();
                }, function (err) {
                    logger.debug("## VP ## => Something went wrong while getting the data from IOP");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while getting the data from IOP");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1);
                });
            },
            (callback) => {
                let query = queryFactory.fetchQuery('getprojectBuildInfo');

                oraUtil.execute(query, { project_num }, function (err, result) {
                    if (err) {
                        logger.info("Error getting the data from VP DB ");
                        let err = new error('500', 'Internal Server Error', "Server was not able to get values from VP DB");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                    else {
                        logger.debug("Succesfully retrived data in the table ");
                        output['vp_data'] = result;
                        callback();
                    }
                });
            }
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                return res.status(200).json({ output })
            }
        });
    },
    submitIssueReport: function (req, res, next) {
        logger.info("##Vendor Portal## - Inserting issue record submitted by vendor");
        var query = queryFactory.fetchQuery('submitIssueReport');
        var responseArr = new Array();
        let { source, component, task_id, summary, description, vendor_id, vendor_email, created_by } = req.body || {};
        var output = {};
        var params = { source, component, task_id, summary, description, vendor_id, vendor_email, created_by };
        task_id = task_id || "";
        summary = summary || "";

        [source, component, description, vendor_id, vendor_email, created_by].forEach(i => {
            if (_.isEmpty(i) || i == 'undefined' || i == 'null') {
                var err = new error("400", "Bad Request", `Required param ${i} cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
            }
        })
        if (responseArr.length > 0) {
            return res.status(400).json({ output })
        }

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error saving the issue report info");
                logger.debug("Error saving the issue report info: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(500).json(output);
            }
            else {
                logger.info("saved the issue report info:");
                res.status(200).json({ "status": "Success" });
            }
        }, { autoCommit: true, rollbackNeeded: true });
    },
    saveUserActivity: function (req, res, next) {
        logger.info("##Vendor Portal## - Inserting user activity info");
        var responseArr = new Array();
        let {
            login_id,
            userid,
            login_email,
            origin,
            device_id,
            device_name,
            os_version,
            shell_version,
            serial_number,
            app_version,
            app_name
        } = req.body || {};
        var output = {};
        let params = {
            LOGIN_ID: login_id,
            USER_ID: userid,
            LOGIN_EMAIL: login_email,
            ORIGIN: origin,
            DEVICE_ID: device_id,
            DEVICE_NAME: device_name,
            OS_VERSION: os_version,
            APP_VERSION: app_version,
            APP_NAME: app_name,
            SHELL_VERSION: shell_version,
            SERIAL_NUMBER: serial_number,
        }
        if (responseArr.length > 0) {
            return res.status(400).json({ output })
        }

        async.series([
            // (callback) => {
            //     var query = queryFactory.fetchQuery('getOpstrakerId');
            //     issoparams = {
            //         ISSO_USERID: params.ISSO_USER_ID
            //     }

            //     oraUtil.execute(query, issoparams, function (err, result, outBinds, rowsAffected) {
            //         if (err) {
            //             console.log("query", query, params)
            //             logger.debug("Error saving the issue report info: " + err);
            //             responseArr.push(err);
            //             output.Error = responseArr;
            //             console.log("err1", err);
            //             callback(err);
            //         }
            //         else {
            //             logger.info("got the isso user id");
            //             params.OPSTRACKER_USERID = result[0].OPSTRACKER_USERID;
            //             console.log("result", result);
            //             callback();
            //         }
            //     });
            // },

            (callback) => {
                var query = queryFactory.fetchQuery('saveUserActivity');

                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                    if (err) {
                        console.log("query", query, params)
                        logger.error("Error saving the issue report info: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        console.log("err2", err);
                        callback(err);
                    }
                    else {
                        logger.info("saved the user logoin activity info:");
                        console.log("result", result);
                        callback();
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            }

        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                res.status(200).json({ "status": "Success" })
            }
        });

    },

    unLinkVendor: function (req, res, next) {
        logger.info("##Vendor Portal## - Unlinking the vendor from the company");
        var query = queryFactory.fetchQuery('unLinkVendor');
        let getLinkedVendorsList = queryFactory.fetchQuery('getUserInfoToUnlink')
        var responseArr = new Array();
        let { last_updated_by, id } = req.query || {};
        var output = {};
        var params = { last_updated_by, id };
        let idParam = id;

        Object.keys(params).forEach(i => {
            if (_.isEmpty(params[i]) || params[i] == 'undefined' || params[i] == 'null') {
                var err = new error("400", "Bad Request", `Required param ${i} cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
            }
        })

        if (responseArr.length > 0) {
            return res.status(400).json({ output })
        } else {
            params = [last_updated_by];
            id = id.split(',').map(i => i.trim());
            params = [...params, ...id];
            for (let i = 1; i < params.length; i++) {
                query += (i > 1) ? ", :" + i : ":" + i;
            }
            query += " )";

            for (let i = 0; i < id.length; i++) {
                getLinkedVendorsList += (i > 0) ? ", :" + i : ":" + i;
            }
            getLinkedVendorsList += ")";
            idParam = id;
        }

        async.series([
            (callback) => {
                logger.info("Getting linked user profile by id");
                output['vendor_id'] = [];
                oraUtil.execute(getLinkedVendorsList, idParam, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving the data by ids");
                        logger.debug("Error retriving the data by ids: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err);
                    }
                    else {
                        logger.info("No of users retrived:" + result.length);
                        if (result.length > 0) {
                            output['unlink_users'] = result;
                            let companyMap = {};
                            result.forEach(i => {
                                companyMap[i.LINKED_VENDOR_ID] = {};
                                companyMap[i.VENDOR_ID] = {};
                            })
                            output['vendor_id'] = Object.keys(companyMap);
                            callback();
                        } else {
                            output['unlink_users'] = result.length;
                            err = new error("500", "Internal Server Error", "No matching records found");
                            logger.info("No matching records found: " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            callback(err);
                        }
                    }
                });
            },
            (callback) => {
                logger.info("Getting company information");
                let groupedVendorQuery = queryFactory.fetchQuery('getGroupedVendors');
                groupedVendorQuery += ` ${output['vendor_id'].join(',')}) )`
                oraUtil.execute(groupedVendorQuery, {}, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving the company data by ids");
                        logger.debug("Error retriving the company data by ids: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err);
                    }
                    else {
                        output['company'] = {};
                        result.forEach(cmpny => {
                            output['company'][cmpny['VENDOR_ID']] = cmpny;
                        })
                        callback();
                    }
                });
            },
            (callback) => {
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error unlinking the sub contractor to company");
                        logger.debug("Error unlinking the sub contractor to company: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err);
                    }
                    else {
                        logger.info("No of users unlinked:" + rowsAffected);
                        output['unlink_status'] = { "status": "Success", rowsAffected };
                        if (rowsAffected > 0) {
                            output['unlink_status'] = { "status": "Success", rowsAffected };
                            callback();
                        } else {
                            output['unlink_status'] = { "status": "No matching records", rowsAffected };
                            err = new error("500", "Internal Server Error", "No matching records found");
                            logger.info("No matching records found: " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            callback(err);
                        }
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            },
            (callback) => {
                output['emails'] = [];
                output['unlink_users'].forEach((user, uIdx) => {
                    let parentCmpny = output['company'][user['VENDOR_ID']];
                    let linkedCmpny = output['company'][user['LINKED_VENDOR_ID']];
                    let parentBody = `<p>
                        You are the sponsor for ${parentCmpny['VENDOR_NAME']} in ${parentCmpny['VENDOR_REGION']}. Vendor user  ${user['FIRST_NAME']} ${user['LAST_NAME']}, has been unlinked from ${linkedCmpny['VENDOR_NAME']} in ${linkedCmpny['VENDOR_REGION']} as a subcontractor by ${last_updated_by}. If you have any objection, please reach out to ${last_updated_by} for any further discussion.
                        <br/>
                        </p>`;

                    let linkedBody = `
                        You are the sponsor for ${linkedCmpny['VENDOR_NAME']} in ${linkedCmpny['VENDOR_REGION']}. Vendor user  ${user['FIRST_NAME']} ${user['LAST_NAME']}, from ${parentCmpny['VENDOR_NAME']} in ${parentCmpny['VENDOR_REGION']} has been unlinked from ${linkedCmpny['VENDOR_NAME']} in ${linkedCmpny['VENDOR_REGION']} as a subcontractor by ${last_updated_by}.  If you have any objection, please reach out to ${last_updated_by} for any further discussion.
                        </p>`;

                    let emailsList = [
                        { body: parentBody, email: parentCmpny['VENDOR_SPONSER_EMAIL'] },
                        { body: linkedBody, email: linkedCmpny['VENDOR_SPONSER_EMAIL'] }];

                    emailsList.forEach((i, idx) => {
                        let emailData = {
                            recipients: [i.email],
                            bodyData: i.body,
                            cc: [],
                            subject: "VENDOR PORTAL SUBCONTRACTOR UNLINKING NOTIFICATION"
                        };
                        let url = config.oneNotificationEmail.url;

                        logger.info('Received request to send emails for: ' + emailData.recipients);
                        if (config.devDistro.emails) {
                            emailData.recipients = [config.devDistro.emails];
                        }

                        let body = {
                            "body": emailData.bodyData,
                            "from": "Vendor Portal",
                            "sourceName": "Vendor Portal",
                            "transactionId": "Transaction_VP_PMService",
                            "recipients": emailData.recipients,
                            "cc": emailData.cc,
                            "subject": emailData.subject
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

                        logger.info('Sending email to ' + emailData.recipients + ' for ' + emailData.subject);

                        restClient.post(url, args, function (resdata, err) {
                            logger.info('sent email')
                            logger.info(resdata)
                            let resp = JSON.stringify(resdata);
                            logger.info(" Email sent" + resp);
                            output['emails'].push(resdata);
                            if (((idx + 1) == emailsList.length) && (uIdx == output['unlink_users'].length - 1)) {
                                callback();
                            }
                        }, function (err) {
                            logger.info('sent email failed', err)
                            logger.info(" Something went wrong while sending status email" + err);
                            if ((idx + 1) == emailsList.length) {
                                callback(err);
                            }
                        });
                    })
                })
            },
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                res.status(200).json({ output })
            }
        });
    },

    getExistingLinkedUsers: function (req, res, next) {
        logger.info("##Vendor Portal## - Retriving existing linked user profiles");
        var query = queryFactory.fetchQuery('getExistingLinkedUsers');
        var responseArr = new Array();
        let { vendor_email, vendor_id } = req.query || {};
        var output = {};
        var params = { email: vendor_email };

        Object.keys(params).forEach(i => {
            if (_.isEmpty(params[i]) || params[i] == 'undefined' || params[i] == 'null') {
                var err = new error("400", "Bad Request", `Required param ${i} cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
            }
        })
        if (responseArr.length > 1) {
            return res.status(400).json({ output })
        } else {
            output = {};
        }

        if (vendor_id) {
            params = { vendor_id }
            query = queryFactory.fetchQuery('getExisitngLinkedUsersForVendorId');
        }

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error getting linked user profiles");
                logger.debug("Error getting linked user profiles: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(500).json(output);
            }
            else {
                logger.info("Retrived linked user profiles:");
                query = queryFactory.fetchQuery('getGroupedVendors');
                output['users'] = result;
                output['companies'] = [];
                if (result) {
                    params = {};
                    let vendorIds = {};
                    vendorIds[vendor_id] = {};
                    if (vendor_id) {
                        result.forEach(i => {
                            vendorIds[i.LINKED_VENDOR_ID] = {};
                            vendorIds[i.VENDOR_ID] = {}
                        })
                        query += ` ${Object.keys(vendorIds).join(',')}) )`
                    } else {
                        (result.length > 0 ? query += `${result[0]['LINKED_VENDOR_ID']} ))` : query += `-00 ))`);
                    }
                    //vendor_id ? query += ` ${vendor_id}) )` : (result.length > 0 ?  query += `${result[0]['LINKED_VENDOR_ID']} ))` : query += `-00 ))`);
                    oraUtil.execute(query, params, function (grouperVendorErr, groupedVendorResult) {
                        if (grouperVendorErr) {
                            grouperVendorErr = new error("500", "Internal Server Error", "Error getting grouped vendors");
                            logger.debug("Error getting grouped vendors: " + grouperVendorErr);
                            responseArr.push(grouperVendorErr);
                            output.Error = responseArr;
                            res.status(500).json(output);
                        }
                        else {
                            logger.info("Retrived grouped vendors:");
                            output['companies'] = groupedVendorResult;
                            res.status(200).json({ output });
                        }
                    });
                } else {
                    res.status(200).json({ output });
                }
            }
        });
    },

    linkExistingVendorToNewCompany: function (req, res, next) {
        logger.info("##Vendor Portal## - Linking existing vendor to a company");
        var query = queryFactory.fetchQuery('linkExistingVendorToNewCompany');
        var responseArr = new Array();
        let { email, to_link_vendor_id, to_link_vendor_name, to_link_vendor_region, to_link_vendor_sponser_email, created_by, ivr_status } = req.body.data || {};
        var output = {};
        var params = { email, to_link_vendor_id, created_by };

        (Object.keys(params)).forEach(i => {
            if (_.isEmpty(params[i]) || params[i] == 'undefined' || params[i] == 'null') {
                var err = new error("400", "Bad Request", `Required param ${i} cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
            }
        })

        if (responseArr.length > 0) {
            return res.status(400).json({ output })
        }

        /**
         * 1. get user info, his parent company info via email
         *    select a.*, b.* from VENDOR_USER_INFO a, VENDOR_COMPANY_REF b where a.VENDOR_EMAIL=:email and b.vendor_id=a.vendor_id;
         * 2. get to be linked company info by vendor id
         *    select * from VENDOR_COMPANY_REF where vendor_id=:vendor_id;
         * 3. get existing linked profiles of the user
         *    select a.*, b.* from VENDOR_USER_INFO a, VENDOR_COMPANY_REF b where a.VENDOR_ID=:vendor_id and b.vendor_id=a.vendor_id;
         * 4. insert into the table
         * 5. send email to the both vendor companies sponsers
         */
        async.series([
            (callback) => {
                logger.info("Getting user, parent profile by email");
                query = queryFactory.fetchQuery("getUserAndCompanyProfile");
                let tempParams = { email: params.email }
                oraUtil.execute(query, tempParams, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting company, user info for vendor email");
                        logger.debug("Error getting company, user info for vendor email: " + err);
                        responseArr.push(err);
                        output.error = responseArr;
                        callback(err);
                    }
                    else {
                        logger.info("Sucessfully retrived company, user info for vendor id");
                        if (result.length > 1) {
                            err = new error("500", "Internal Server Error", "Retrived more than one record matching the vendor_company and user info criteria for the email");
                            logger.debug("Retrived more than one record matching the vendor_company and user info criteria for the email: " + err);
                            responseArr.push(err);
                            output.error = responseArr;
                            callback(err);
                        } else {
                            output['userAndCompanyInfo'] = result;
                            callback();
                        }
                    }
                });
            },
            (callback) => {
                logger.info("Getting linked users parentby email Id");
                query = queryFactory.fetchQuery("getExistingLinkedUsers") + ` and LINK_STATUS='Y'`;
                let tempParams = { email: params.email }
                oraUtil.execute(query, tempParams, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting existing user info for vendor email id");
                        logger.debug("Error getting existing user info for vendor email id: " + err);
                        responseArr.push(err);
                        output.error = responseArr;
                        callback(err);
                    }
                    else {
                        logger.info("Sucessfully retrived user info for vendor email id");
                        if (result.length > 0) {
                            let msg = `Vendor user ${output['userAndCompanyInfo'][0]['FIRST_NAME']} ${output['userAndCompanyInfo'][0]['LAST_NAME']}, is at their max linked Vendors. Please contact ${result[0]['LINKED_BY']} for further assistance`
                            output = {};
                            err = new error("500", "Internal Server Error", msg);
                            logger.info("Max no of linked profiles limit exceeded: " + err);
                            responseArr.push(err);
                            output.error = responseArr;
                            callback(err);
                        } else {
                            output['existingLinkedProfiles'] = result;
                            callback();
                        }
                    }
                });
            },

            (callback) => {
                logger.info("Linking the vendor to new comapny");
                query = queryFactory.fetchQuery("linkExistingVendorToNewCompany");
                params['contact_uuid'] = output['userAndCompanyInfo'][0]['CONTACT_UNID'];
                params['opstracker_userid'] = output['userAndCompanyInfo'][0]['OPSTRACKER_USERID'];
                params['vendor_id'] = output['userAndCompanyInfo'][0]['VENDOR_ID'] + '';
                params['status'] = 'Y';
                params['ivr_status'] = ivr_status || 'N';

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error inserting/linking user info for vendor company");
                        logger.debug("Error inserting/linking user info for vendor company: " + err);
                        responseArr.push(err);
                        output.error = responseArr;
                        callback(err);
                    }
                    else {
                        logger.info("Sucessfullyinserted/linked user to new vendor_id");
                        output['linkStatus'] = 'Success';
                        callback();
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            },
            (callback) => {
                let parentBody = `<p>
            You are the sponsor for ${output['userAndCompanyInfo'][0]['VENDOR_NAME']} in ${output['userAndCompanyInfo'][0]['VENDOR_REGION']}. Vendor user  ${output['userAndCompanyInfo'][0]['FIRST_NAME']} ${output['userAndCompanyInfo'][0]['LAST_NAME']}, has been added to ${to_link_vendor_name} in ${to_link_vendor_region} as a subcontractor by ${created_by}. If you have any objection, please reach out to ${created_by} for any further discussion.
            <br/>
            </p>`;

                let linkedBody = `
            You are the sponsor for ${to_link_vendor_name} in ${to_link_vendor_region}. Vendor user  ${output['userAndCompanyInfo'][0]['FIRST_NAME']} ${output['userAndCompanyInfo'][0]['LAST_NAME']}, from ${output['userAndCompanyInfo'][0]['VENDOR_NAME']} in ${output['userAndCompanyInfo'][0]['VENDOR_REGION']} has been added into ${to_link_vendor_name} in ${to_link_vendor_region} as a subcontractor by ${created_by}.  If you have any objection, please reach out to ${created_by} for any further discussion.
            </p>`;

                let emailsList = [
                    { body: parentBody, email: output['userAndCompanyInfo'][0]['VENDOR_SPONSER_EMAIL'] },
                    { body: linkedBody, email: to_link_vendor_sponser_email }];
                output['emails'] = [];

                emailsList.forEach((i, idx) => {
                    let emailData = {
                        recipients: [i.email],
                        bodyData: i.body,
                        cc: [],
                        subject: "VENDOR PORTAL SUBCONTRACTOR LINKING NOTIFICATION"
                    };
                    let url = config.oneNotificationEmail.url;

                    logger.info('Received request to send emails for: ' + emailData.recipients);
                    if (config.devDistro.emails) {
                        emailData.recipients = [config.devDistro.emails];
                    }
                    let body = {
                        "body": emailData.bodyData,
                        "from": "Vendor Portal",
                        "sourceName": "Vendor Portal",
                        "transactionId": "Transaction_VP_PMService",
                        "recipients": emailData.recipients,
                        "cc": emailData.cc,
                        "subject": emailData.subject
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

                    logger.info('Sending email to ' + emailData.recipients + ' for ' + emailData.subject);

                    restClient.post(url, args, function (resdata, err) {
                        logger.info('sent email')
                        logger.info(resdata)
                        let resp = JSON.stringify(resdata);
                        logger.info(" Email sent" + resp);
                        output['emails'].push(resdata);
                        if ((idx + 1) == emailsList.length) {
                            callback();
                        }
                    }, function (err) {
                        logger.info('sent email failed', err)
                        logger.info(" Something went wrong while sending status email" + err);
                        if ((idx + 1) == emailsList.length) {
                            callback(err);
                        }
                    });
                })
            }
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                res.status(200).json({ output })
            }
        });
    },
    /** 
         * 1. retrieve the existing iSSO ID from vendor_user_info table based on opstracker_userid
         *    select ISSO_USERID from VENDOR_USER_INFO where OPSTRACKER_USERID=:OPSTRACKER_USERID`,
         * 2. call ISSO API to delete the user in ISSO if "channel": "NetworkVendorPortal" 
         * restClient.remove
         * 3. reset the registration attributes
                update vendor_user_info set ISSO_USERID = null, IS_ISSO_REG='N' where OPSTRACKER_USERID='<opstrackerId>';
                update vendor_reg_invite set isso_reg_time=null, INVITE_EXP_TIME=systimestamp+<config>
                where USER_UUID=(select USER_UUID from vendor_user_info where OPSTRACKER_USERID='<opstrackerId>');
         * 4. send the registration email with the link
         */
    issoResetAccount: function (req, res, next) {
        logger.info("##Vendor Portal## - iSSO password reset without security questions");
        var responseArr = new Array();
        var userid = req.params.opstrackerId
        var issoUserId = req.params.issoUserId
        var output = {};
        var params = { issoUserId, userid };
        let self = this;
        (Object.keys(params)).forEach(i => {
            if (_.isEmpty(params[i]) || params[i] == 'undefined' || params[i] == 'null') {
                var err = new error("400", "Bad Request", `Required param ${i} cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
            }
        })

        if (responseArr.length > 0) {
            return res.status(400).json({ output })
        }
        async.series([

            (callback) => {
                var url = config.PMList.vpIssoUrl + `v1/user/${issoUserId}`
                var args = {
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## ISSO suspend user ## => URL :", url);
                restClient.get(url, args, function (data, response) {
                    logger.info("## VP ## => Data retrieved from SSO :" + data.channel);
                    if (data.channel === 'NetworkVendorPortal') {
                        let deleteUrl = url + `/delete`
                        restClient.remove(deleteUrl, args, function (data2, response) {
                            logger.info("## VP ## => Data retrieved from SSO :");
                            if (data2.code != '200 OK') {
                                let err1 = new error(404, "Not Found", data2.message);
                                responseArr.push(err1);
                                output.errors = responseArr;
                                callback(err1);
                                return;
                            }
                            callback();
                        }, function (err) {
                            logger.info("## VP ## => Something went wrong while deleting the user in ISSO");
                            let err1 = new error("500", "Internal server error", "Internal server error occured while deleting the user in ISSO");
                            responseArr.push(err1);
                            output.errors = responseArr;
                            callback(err1);
                        });
                    }
                    else if (data.channel) {
                        callback();
                    }
                    else if (data.code && data.message === 'User ID may not exist') {
                        callback();
                    }
                    else {
                        logger.info("## VP ## => Error from getting the user in SSO" + data);
                        let err1 = new error(404, "Not Found", data.message);
                        responseArr.push(err1);
                        output.errors = responseArr;
                        callback(err1);
                    }

                }, function (err) {
                    logger.info("## VP ## => Something went wrong while getting the user in SSO");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while getting the data from SSO");
                    responseArr.push(err1);
                    output.errors = responseArr;
                    callback(err1);
                });
            },
            (callback) => {
                logger.info("Req type: " + "UPDATE");
                query = queryFactory.fetchQuery('updateVendorUserProfile');
                params = { IS_ISSO_REG: 'N', ISSO_USERID: null, OPSTRACKER_USERID: userid, LAST_UPDATED_BY: userid }
                oraUtil.execute(query, params, function (err, insertResult, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("Error in updating isso userid: " + err);
                        err = new error("500", "Internal Server Error", "Error updating isso userid");
                        responseArr.push(err);
                        output.error = responseArr;
                        logger.transport("Response: " + JSON.stringify(output));
                        callback(err);
                    } else {
                        logger.info(`after resetting reg attr ${outbinds, rowsAffected, insertResult}`);
                        req.query.userId = userid;
                        self.resetUserActivationInvite(req, res, next);
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            },
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else {
                res.status(200).json({ output })
            }
        });
    },
    getReceivedSitesList: function (req, res, next) {
        logger.info("## VP ## => Getting Received Sites data for a vendor :");
        var query = queryFactory.fetchQuery('getVendorEmailList');
        let output = {};
        let params = {};
        let vendorId = req.query.vendorid || null
        let resArray = new Array();
        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == null) {
            var err = new error("400", "Bad Request", "vendorId cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        query = query + ` where vendor_id= ${vendorId}`
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error while getting recived sites data");
                logger.info("Error while getting recived sites data: " + err);
                resArray.push(err);
                output.error = resArray;
                return res.status(500).json(output);
            } else {
                logger.info(outbinds, rowsAffected, result)
                return res.status(200).json({ 'count': result.length, 'receivedSitesData': result.length > 0 ? result : {} });
            }
        });
    },
    validateDispatchAddress: function (req, res, next) {
        logger.info("## VP ## => Fetching lat long for address :");
        let output = {};
        let resArray = new Array();

        let { address } = req.query;
        if (_.isEmpty(address) || address == 'undefined' || address == null) {
            var err = new error("400", "Bad Request", "address cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let apikey = config.mapApiKey;
        var url = `${config.mapUrl}?key=${apikey}&address=${address}`;
        var args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info(url)
        restClient.get(url, args, function (data, response) {
            logger.info("## VP ## => Data Retrived :");

            if (data && data.results) {
                logger.info(`## VP ## => Received lat long info for address : ${address}`);
                return res.status(200).json({ 'results': data.results });
            } else {
                logger.info("## VP ## => No data found for the address ");
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                resArray.push(err);
                resArray.push(data);
                output.errors = resArray;
                res.status(404).json({ output });
            }
        }, function (err) {
            logger.info("## VP ## => Something went wrong while fetching address data from google map " + err);
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching address lat long data");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json({ output });
        });
    },
    /**
     * This method is used to retrieve the project details based on project number 
     * from CSI and insert/update it in the PROJECT_DETAILS vp db.
     * @param {*} req 
     * @param {*} res 
     * @param {*} next 
     * @returns 
     */
    getProjectDetails: async (req, res, next) => {
        let output = {};
        let resArray = new Array();
        let csiProjectDetails = {};

        let { market, submarket, project_number } = req.query;

        if (_.isEmpty(market) || market == 'undefined' || market == null) {
            var err = new error("400", "Bad Request", "market cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == null) {
            var err = new error("400", "Bad Request", "submarket cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(project_number) || project_number == 'undefined' || project_number == null) {
            var err = new error("400", "Bad Request", "project_number cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        var url = `${config.iopProjectServiceUrl}/siteintegration/vp/project/details?project_number=${project_number}`;
        var args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };

        async.series([
            (CB1) => {
                logger.info("Getting project info from project_number");
                restClient.get(url, args, (data, response) => {
                    logger.info("## VP ## => Project Details Retrived from CSI");

                    if (data && data.projects && data.projects.length >= 0) {
                        logger.info(`## VP ## => Received ${data.projects.length} projects`);
                        csiProjectDetails = data.projects[0];
                        if (csiProjectDetails?.project_initiative?.length > 0)
                            csiProjectDetails.project_initiative = [...new Set(csiProjectDetails.project_initiative.map(i => {
                                return i === 'VRAN' ? 'CBAND' : i
                            }))]
                        CB1();
                    } else {
                        CB1();
                    }
                }, (err) => {
                    logger.info("## VP ## => Something went wrong while fetching the project data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the project data");
                    resArray.push(err1);
                    output.errors = resArray;
                    CB1(err1);
                });
            },
            // (CB2) => {
            //     let dbParams = prepareProjectDetailsDBParams(csiProjectDetails);
            //     let query = queryFactory.fetchQuery('upsertProjectDetails');
            //     oraUtil.execute(query, dbParams, function (err, result, outbinds, rowsAffected) {
            //         if (err) {
            //             err = new error("500", "Internal Server Error", "Error while inserting/updating the project details");
            //             logger.info("Error while inserting/updating the project details: " + err);
            //             resArray.push(err);
            //             output.errors = resArray;
            //             CB2(err);
            //         } else {
            //             logger.info(outbinds, rowsAffected, result)
            //             CB2();
            //         }
            //     }, { autoCommit: true, rollbackNeeded: true })
            // }
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ output });
            } else if (csiProjectDetails && Object.keys(csiProjectDetails).length > 0 && (market == csiProjectDetails.market && submarket == csiProjectDetails.submarket)) {
                output = csiProjectDetails
                return res.status(200).json({ output })
            } else {
                output.message = 'No result found for the given project number';
                return res.status(404).json({ output })
            }
        });
    },

    /**
     * This method is used to retrieve the data from cq based on project number, test type, vdu type
     * @param {*} req 
     * @param {*} res 
     * @param {*} next 
     * @returns 
     */
    loadCqDataForVdu: async (req, res, next) => {
        let output = {}
        let cfg = req.body.cfg_request || {}
        let projectId = req.body.cfg_request.project_id || ''
        if (_.isEmpty(req.body) || req.body == 'undefined' || !req.body.cfg_request || Object.keys(cfg).length === 0) {
            var err = new error("400", "Bad Request", "Request body cannot be empty / undefined");
            output.errors = [err];
            logger.error(`Error in Loading CqData, Error: Request body cannot be empty / undefined for projectId: ${projectId}`);
            return res.status(400).json(output);
        }
        let url = config.iopServiceUrl + `/samsungcfg/vdu/validates/loadcq`
        var args = {
            data: {
                'cfg_request': cfg
            },
            headers: {
                "Cache-Control": "no-cache",
                "Content-Type": "application/json"
            }
        };
        restClient.post(url, args, function (data, response) {
            if (data && response.statusCode == 200 && data.cfg_request) {
                logger.info(`Successfully received data after LoadCqData for projectId: ${projectId}`);
                output = data.cfg_request
                let vdu_list = []
                output.vdu_list.map(row => {
                    if (row.vdu_id[row.vdu_id.length - 4] === '3')
                        vdu_list.push(row)
                })
                output.vdu_list = vdu_list
                return res.status(200).json({ cfg_request: output });
            }
            else {
                var err = new error(data.errors[0].status, data.errors[0].title, data.errors[0].detail)
                output.errors = [err]
                logger.error(`Error while loading Cq Data for projectId: ${projectId}, Error:${data.errors[0].detail}`);
                return res.status(data.errors[0].status).json(output)
            }
        })
    },

    /**
     * This method is used to validate the vdu info and return the request id in response
     * @param {*} req 
     * @param {*} res 
     * @param {*} next 
     * @returns 
     */
    generateVduValidation: async (req, res, next) => {
        let cfg = req.body.cfg_request || {}
        let userId = req.body.user_id || ''
        let projectId = req.body.cfg_request.project_id || ''
        let output = {}
        if (_.isEmpty(req.body) || req.body == 'undefined' || req.body == 'null' || !req.body.cfg_request || Object.keys(cfg).length === 0 || !userId) {
            var err = new error("400", "Bad Request", "Request body or userId cannot be empty / undefined");
            output.errors = [err];
            logger.error(`Error in generating vdu validation, Error: Request body or userId cannot be empty / undefined for projectId: ${projectId}`);
            return res.status(400).json(output);
        }
        let url = config.iopServiceUrl + `/samsungcfg/generate/vdu/validates`
        var args = {
            data: {
                'user_id': userId,
                'cfg_request': cfg
            },
            headers: {
                "Cache-Control": "no-cache",
                "Content-Type": "application/json"
            }
        };
        restClient.post(url, args, function (data, response) {
            if (data && response.statusCode == 200 && data.request_id) {
                logger.info(`Successfully received data after vdu validation for projectId: ${projectId}`);
                output = data
                return res.status(200).json({ output });
            }
            else if(data.errors && data.errors.length > 0){
                var err = new error(data.errors[0].status, data.errors[0].title, data.errors[0].detail)
                output.errors = [err]
                logger.error(`Error while validating vdu for projectId: ${projectId}, Error:${data.errors[0].detail}`);
                return res.status(data.errors[0].status).json(output)
            }else {
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                output.errors = [err]
                logger.error(`Error while validating vdu for projectId: `);
                return res.status(404).json(output);
            }        
        })
    },

    /**
     * This method is used to get all the mmulink info
     * @param {*} req 
     * @param {*} res 
     * @param {*} next 
     * @returns 
     */
    getAllMMULinkRequests: function (req, res, next) {
        logger.info("## VP ## => Fetching MMU link requests for project_num :");
        let output = {};
        let resArray = new Array();

        let { project_num } = req.query;
        if (!project_num) {
            var err = new error("400", "Bad Request", "Project number cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let url = config.iopServiceUrl + `/samsungcfg/project/${project_num}/requests/vdu/validates`;
        var args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };

        restClient.get(url, args, function (data, response) {
            logger.info("## VP ## => Retrived from url:" + url);

            if (data && data.cfg_requests) {
                logger.info(`## VP ## =>  MMU link requests for project_num  : ${project_num}`);
                let result = data.cfg_requests.sort((a, b) => new Date(b.CREATED_ON) - new Date(a.CREATED_ON))
                result = result && result.filter(m => m.DESCRIPTION.toLowerCase().includes('mmu links check'))
                return res.status(200).json({ "cfg_requests": result });
            } else {
                logger.info("## VP ## => No data found for the project_num ");
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                resArray.push(err);
                resArray.push(data);
                output.errors = resArray;
                res.status(404).json({ output });
            }
        }, function (err) {
            logger.info("## VP ## => Something went wrong while fetching MMU link requests for project_num " + err);
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching  MMU link requests for project_num ");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json({ output });
        });
    },

    /**
     * This method is used to download and view the mmu result based on request_id
     * @param {*} req 
     * @param {*} res 
     * @param {*} next 
     * @returns 
     */
    viewDownloadMMUResult: function (req, res, next) {
        logger.info("## VP ## => Fetching MMU link test result for request_id :");
        let output = {};
        let resArray = new Array();

        let { request_id } = req.query;
        if (!request_id) {
            var err = new error("400", "Bad Request", "Request id  cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        var url = config.iopServiceUrl + `/samsungcfg/request/${request_id}/config/view `;
        var args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };

        restClient.get(url, args, function (data, response) {
            logger.info("## VP ## => Data Retrieved :");

            if (data && data.req_details) {
                logger.info(`## VP ## =>   MMU link test result for request_id  : ${request_id}`);
                return res.status(200).json(data);
            } else {
                logger.info("## VP ## => No data found for the request_id ");
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                resArray.push(err);
                resArray.push(data);
                output.errors = resArray;
                res.status(404).json({ output });
            }
        }, function (err) {
            logger.info("## VP ## => Something went wrong while fetching MMU link test result for request_id " + err);
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching MMU link test result for request_id");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json({ output });
        });
    },
    getVendorDomains: function (req, res, next) {
        logger.info("## IVR DOMAINS ## => API to Retrieve Vendor company for userid");
        let output = {};
        let resArray = new Array();

        let { user_id } = req.query;
        if (_.isEmpty(user_id) || user_id == 'undefined' || user_id == null) {
            var err = new error("400", "Bad Request", "user_id cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        var url = `${config.ivrServiceUrl}/domaintech/getVendorDomains`;
        var args = {

            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "userid": user_id
            }
        };
        logger.info(`## IVR DOMAINS ## => URL : ${url}`);
        restClient.get(url, args, function (data, response) {
            logger.info("## IVR DOMAINS ## => Data Retrieved :");
            if (data && data.userId) {
                logger.info(`## IVR DOMAINS ## => Retrieved Vendor company domains for userid : ${user_id}`);
                return res.status(200).json(data);
            } else {
                logger.info("## IVR DOMAINS ## => No data found for the user_id ");
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                resArray.push(err);
                resArray.push(data);
                output.errors = resArray;
                res.status(404).json(output);
            }
        }, function (err) {
            logger.info("## IVR DOMAINS ## => Something went wrong while fetching Vendor company for userid " + err);
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching Vendor company for userid");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },
 
    logAction :function (req, res, next) {
       
        logger.info("##Vendor portal## - Logging Actions");
        let user_id = req.query.user_id;
        let action = req.query.action;
        let query = queryFactory.fetchQuery('insertActions');

        let output = {};
        let resArray = new Array();
        if (_.isEmpty(user_id) || user_id == 'undefined' || user_id == 'null') {
            logger.debug("## IOP ## => Required field UserId cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field UserId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(action) || action == 'undefined' || action == 'null') {
            logger.debug("## IOP ## => Required field Action cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field Action cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let params = {}
        params.USER_ID = req.query.user_id;
        params.WORKORDER_ID = req.query.workorder_id;
        params.EMAIL_ADDRESS = req.query.email;
        params.ACTION = req.query.action;
        params.MARKET = req.query.market;
        params.SUB_MARKET = req.query.sub_market;
        params.VENDOR_ID = req.query.vendor_id;
        params.ACTION_NAME = req.query.action_name || null;
        params.ACTION_OPTION = req.query.action_option || null;
        params.OSW_ID = req.query.osw_id || null;

            oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                if (err) {
                    res.status(200).json({"logAction":"Error"});
                    logger.info("Error inserting Action: " + err);
                }
                else {
                    res.status(200).json({"logAction":"Success"});
                    logger.info("Action inserted into Database");
                }
            });
           
        },


    recentActivity :function (req, res, next) {
       
        logger.info("##Vendor portal## - Recent Activity");
        let user_id = req.params.user_id;
        let query = queryFactory.fetchQuery('recentActivity');

        let output = {};
        let resArray = new Array();
        if (_.isEmpty(user_id) || user_id == 'undefined' || user_id == 'null') {
            logger.debug("## IOP ## => Required field UserId cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field UserId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        
        let params = {}
        params.USER_ID = req.params.user_id;


            oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                if (err) {
                var errmsg = new error("500", "Internal Server Error", "Error while getting Recent Activity data");
                logger.info("Error while getting Recent Activity data: " + err);
                resArray.push(errmsg);
                output.errors = resArray;
                return res.status(500).json(output);
                }
                else {
                    logger.info("Succesfully retrieved the Recent Activities");
                    return res.status(200).json({"recent_activities":result});
                }
            });
           
        },
        
        getCountofVPAutomationEnableDisable :function (req, res, next) {
       
            logger.info("##Vendor portal## - Count of VP Automation enbaled/disabled data");
            let vendor_id = req.params.vendor_id;
            let query = queryFactory.fetchQuery('getCountVpAutomationAudit');
    
            let output = {};
            let resArray = new Array();
            if (_.isEmpty(vendor_id) || vendor_id == 'undefined' || vendor_id == 'null') {
                logger.debug("## Vendor portal ## => Required field vendor_id cannot be null/undefined");
                var err = new error("400", "Bad Request", "Required field vendor_id cannot be null/undefined");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            
            let params = {}
            params.vendor_id = req.params.vendor_id;
    
    
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                    var errmsg = new error("500", "Internal Server Error", "Error while getting VP Automation enbaled/disabled data count");
                    logger.info("Error while getting Count of VP Automation enbaled/disabled data: " + err);
                    resArray.push(errmsg);
                    output.errors = resArray;
                    return res.status(500).json(output);
                    }
                    else {
                        logger.info("Succesfully VP Automation enbaled/disabled");
                        return res.status(200).json({"VPAutomationCount":result});
                    }
                });
               
            },

        updateAutoVpPermission: function (req, res, next) {
            logger.info("##Vendor Portal## - Change Auto VP Permission")
            let sqlQuery = queryFactory.fetchQuery('changeAutoVpPermission');
            let output = {}
            let responseArr = []
            let vendorCompanyUniqueIDS = req.body.vendorCompanyUniqueIDS;
            let auto_vp_Status = req.body.auto_vp_Status;
            let updated_by=req.body.updated_by;
            
            if (!vendorCompanyUniqueIDS) {
                var err = new error("400", "Bad Request", `Required param Vendor_ID cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output)
            }
            for (let i = 0; i < vendorCompanyUniqueIDS.length; i++) {
                sqlQuery += (i > 0) ? "," +  vendorCompanyUniqueIDS[i] :  vendorCompanyUniqueIDS[i];
            }
            sqlQuery += ")";
            if (!auto_vp_Status ) {
                var err = new error("400", "Bad Request", `Required param auto_vp_Status cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output)
            }
            if (!updated_by ) {
                var err = new error("400", "Bad Request", `Required param updated_by cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output)
            }
            let params = {  auto_vp_Status,lastUpdatedBy: updated_by};
            oraUtil.execute(sqlQuery, params, function (err, result, outbinds, rowsAffected) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error updating VP auto Permission");
                    logger.debug("Error in updating VP auto Permission: " + err);
                    responseArr.push(err);
                    output.errors = responseArr;
                    return res.status(500).json(output);
                } else {
                    logger.info(outbinds, rowsAffected, result)
                    return res.status(200).json({ 'updateAutoVpPermission': "Auto VP permission is updated successfully" });
                }
            }, { autoCommit: true, rollbackNeeded: true });
        },
        getUserInfoCompanyLinked: function (req, res, next) {
            logger.info("##Vendor Portal## - getUserInfoCompanyLinked")
            let sqlQuery = queryFactory.fetchQuery('getUserInfoCompanyLinked');
            let output = {}
            let responseArr = []
            let vendorIDS = req.body.vendorIDS;
            
            if (!vendorIDS) {
                var err = new error("400", "Bad Request", `Required param Vendor_ID cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output)
            }            
            for (let i = 0; i < vendorIDS.length; i++)
                sqlQuery += (i > 0) ? "," +  vendorIDS[i] :  vendorIDS[i];
                sqlQuery += ")";
                let params={};                               
            oraUtil.execute(sqlQuery, params, function (err, result, outbinds, rowsAffected) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error retrieving UserInfoCompanyLinked");
                    logger.debug("Error retrieving UserInfoCompanyLinked: " + err);
                    responseArr.push(err);
                    output.errors = responseArr;
                    return res.status(500).json(output);
                } else {
                    logger.info(outbinds, rowsAffected, result)
                    return res.status(200).json({result});
                }
            });
        },
        getVendorUserInfo: function (req, res, next) {
            logger.info("## OSW ## - API to get vendor user info");
            var responseArr = new Array();
            var output = {};
            let query = queryFactory.fetchQuery('getVendorUserInfo');
            let userId = req.params.userId;
            let params = {userId};
            
            if (_.isEmpty(userId) || userId == 'undefined' || userId == 'null') {
                let err = new error("400", "Bad Request", `Required param userId cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }
            
            new Promise((resolve, reject) => {
                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                   if (err) {
                       logger.info("Error while Retrieving vendor user info from DB: " + err);
                       err = new error("500", "Internal Server Error", "Error while Retrieving Vendor User Info");
                       reject(err);
                    }
                    else {
                       logger.info("Sucessfully retrieved Vendor User Info for userId: "+ req.params.userId);
                       resolve(result) ;
                    }
                });
            }).then(result =>{
                logger.info("Vendor User Info: "+ result)
                if(result?.length > 0) {
                    latestUpdatedUser = result[0]
                    if(latestUpdatedUser?.LINK_STATUS == 'Y') {
                        res.status(200).json({output: {vendors : latestUpdatedUser}})
                    } else {
                        res.status(200).json({output: {vendors : {}}})
                    }
                } else {
                    res.status(200).json({output: {vendors : {}}})
                }
            }).catch((err) => {
                logger.info("Error while Retrieving vendor User Info from DB: " + err);
                responseArr.push(err);
                output.errors = responseArr;
                res.status(500).json(output)
            });
        },
        getVendorInfoVendorUserDashboard:function(req,res,next){
            logger.info("getVendorInfoVendorUserDashboard function invoked");
            var responseArr = new Array();
            let output = {};
            let params = {}
                let query = queryFactory.fetchQuery('getCompanyInfoForVendorCompanyDetails');

                new Promise((resolve, reject) => {
    
                    oraUtil.execute(query, params, function (err, result) {
                       if (err) {
                           logger.info("Error while Retrieving getCompanyInfoForVendorDetails from DB: " + err);
                           err = new error("500", "Internal Server Error", "Error while Retrieving  CompanyInfoForVendorDetails");
                           reject(err);
                       }
                       else {
                           logger.info("Sucessfully retrieved  CompanyInfoForVendorDetails: "+  req.query.vendor_region+req.query.vendor_area);
                        //    resolve(result) ;
                           let companydetails = result;
                          
                           query = queryFactory.fetchQuery('getOSWVendorCount'); 
   
                            oraUtil.execute(query, {}, function (err, result2) {
                               if (err) {
                                   logger.info("Error while Retrieving getOSWVendorCount from DB: " + err);
                                   err = new error("500", "Internal Server Error", "Error while Retrieving OSWVendorCount");
                                   reject(err);
                               }
                               else {
                                   logger.info("Sucessfully retrieved  OSWVendorCount: "+  req.query.vendor_region+req.query.vendor_area);
                                   resolve({companydetails, OSWVendors : result2}) ;
                                   

                               }
                            })
                        
                       }
                   });
                   })
                   .then(result =>{
                        logger.info("CompanyInfoForVendorDetails: "+ result.length)
                        res.status(200).json({companyinfoforvendorDetails : result.companydetails, OSWVendors : result.OSWVendors})
                   }).catch((err) => {
                        logger.info("Error while Retrieving CompanyInfoforVendorDetails from DB: " + err);
                        responseArr.push(err);
                        output.errors = responseArr;
                        res.status(500).json(output)
                  });
        
        },

        //

        getOSWVendorCount:function(req,res,next){
            logger.info("getOSWVendorCount function invoked");
            var responseArr = new Array();
            let output = {};
            let params = {}
                let query = queryFactory.fetchQuery('getOSWVendorCount');
                new Promise((resolve, reject) => {
    
                    oraUtil.execute(query, params, function (err, result) {
                       if (err) {
                           logger.info("Error while Retrieving getOSWVendorCount from DB: " + err);
                           err = new error("500", "Internal Server Error", "Error while Retrieving OSWVendorCount");
                           reject(err);
                       }
                       else {
                           logger.info("Sucessfully retrieved  OSWVendorCount: "+  req.query.vendor_region+req.query.vendor_area);
                           resolve(result) ;
                       }
                   });
                   })
                   .then(result =>{
                        logger.info("OSWVendorCount: "+ result.length)
                        res.status(200).json({OSWVendorCount : result})
                   }).catch((err) => {
                        logger.info("Error while Retrieving OSWVendorCountben from DB: " + err);
                        responseArr.push(err);
                        output.errors = responseArr;
                        res.status(500).json(output)
                  });
        
        },
        //
        getVendorRegionsFromCompany: function (req, res, next) {
            logger.info("## CompanyInfo ## - API to retrieve companyInfo for a vendor");
            var responseArr = new Array();
            var output = {};
            if (_.isEmpty(req.query.vendor_mdg_id) || req.query.vendor_mdg_id == 'undefined' || req.query.vendor_mdg_id == 'null') {
                let err = new error("400", "Bad Request", `Required param vendor_mdg_id cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }
            let query = queryFactory.fetchQuery('getCompanyInfoForVendor');
            let params = {vendor_mdgid : req.query.vendor_mdg_id};
            
            new Promise((resolve, reject) => {
    
                oraUtil.execute(query, params, function (err, result) {
                   if (err) {
                       logger.info("Error while Retrieving get CompanyInfoforVendor from DB: " + err);
                       err = new error("500", "Internal Server Error", "Error while Retrieving  CompanyInfoforVendor");
                       reject(err);
                   }
                   else {
                       logger.info("Sucessfully retrieved  CompanyInfoforVendor: "+ req.query.vendor_mdg_id);
                       resolve(result) ;
                   }
               });
               })
               .then(result =>{
                    logger.info("CompanyInfoforVendor details: "+ result.length)
                    res.status(200).json({companyinfoforvendor : result})
               }).catch((err) => {
                    logger.info("Error while Retrieving CompanyInfoforVendor from DB: " + err);
                    responseArr.push(err);
                    output.errors = responseArr;
                    res.status(500).json(output)
              });
        },
        getScheduledEventsforSite: function (req, res, next) {
            logger.info("##Vendor portal## - Getting all ScheduledEvents for Site");
            let output = {};
            let resArray = new Array(); 
            let startDate=req.query.startDate;
            let endDate=req.query.endDate;
            let siteUnid=req.query.siteUnid;
            if (_.isEmpty(startDate) || startDate == 'undefined' || startDate == 'null') {
                let err = new error("400", "Bad Request", `Required param startDate cannot be null/undefined`);
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            if (_.isEmpty(endDate) || endDate == 'undefined' || endDate == 'null') {
                let err = new error("400", "Bad Request", `Required param endDate cannot be null/undefined`);
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == 'null') {
                let err = new error("400", "Bad Request", `Required param siteUnid cannot be null/undefined`);
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }

            let args = {
                parameters: {},
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                }
            };
            let url=config.iopServiceUrl+`/opscalendar/event/get?startDate=${startDate}&endDate=${endDate}&siteUnid=${siteUnid}`;
                      
            restClient.get(url,args,function (data, response) {
                logger.info("## ScheduledEvents ##-Getting all ScheduledEvents for Site");                
                if (data && data.status==200 && data["data"]) {
                    res.status(200).json(data)
                }
                else {
                    logger.info("## ScheduledEvents ##-Getting all ScheduledEvents for Site  ");
                    let err = new error('500', 'Internal Server Error', "Error while getting all ScheduledEvents for Site data ");
                    resArray.push(err);
                    output.errors = resArray;
                    res.status(500).json(output);
                }
            }, function (err) {
                logger.debug("## sites ## => Something went wrong while getting ScheduledEvents data for Site in a particular date range ");
                let err1 = new error("500", "Internal server error", "Internal server Error while getting ScheduledEvents data for Site in a particular date range");
                resArray.push(err1);
                output.errors = resArray;
                res.status(500).json(output);
            });
    
    
    
        },
    getProjectInfoSlr: async (req, res, next) => {
        let output = {};
        let resArray = new Array();

        let { project_number } = req.query;

        if (_.isEmpty(project_number) || project_number == 'undefined' || project_number == null) {
            var err = new error("400", "Bad Request", "project_number cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        var url = `${config.iopProjectServiceUrl}/siteintegration/vp/project/details?project_number=${project_number}`;
        var args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        restClient.get(url, args, function (data, response) {
            logger.info("Getting project info from project_number");
            if (data && data.projects && data.projects.length >= 0) {
                logger.info(`## VP ## => Received ${data.projects.length} projects`);
                let csiProjectDetails = data.projects[0];
                return res.status(200).json({data : csiProjectDetails});
            }  else {
                logger.info("## VP ## => Something went wrong while fetching the project data");
                let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the project data");
                resArray.push(err1);
                output.errors = resArray;
                res.status(404).json(output);
            }
        }, function (err) {
            logger.info("## VP ## => Something went wrong while fetching the project data" + err);
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching project data");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
        
    },
    getQueryResult: function (req, res, next) {
        logger.info("getQueryResult function invoked");
        var responseArr = new Array();
        let output = {};
        let params = {};
        try {
            let queryDb = req.body?.queryDb?.toUpperCase() || '';
            logger.info("queryDb: " + queryDb)
            if (queryDb && (queryDb.split(' ').includes('UPDATE') || queryDb.split(' ').includes('DELETE'))) {
                logger.info("Invalid request query " +queryDb.split(' ').includes('UPDATE') + queryDb.split(' ').includes('DELETE'));
                let err = new error("400", "Bad request", "Invalid request query");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output)
            } else if (queryDb.includes('SELECT')) {
                new Promise((resolve, reject) => {
                    oraUtil.execute(queryDb, params, function (err, result) {
                        if (err) {
                            logger.info("Error while Retrieving from DB: " + err);
                            let errorObj = new error("500", "Internal Server Error", "Error while Retrieving");
                            reject(errorObj);
                        }
                        else {
                            logger.info("Sucessfully retrieved data: " + queryDb);
                            resolve(result);
                        }
                    });
                }).then(result => {
                        logger.info("Result: " + result.length)
                        return res.status(200).json({result})
                    }).catch((err) => {
                        logger.info("Error while Retrieving query result from DB: " + err);
                        responseArr.push(err);
                        output.errors = responseArr;
                        return res.status(500).json(output)
                    });
            } else throw 'Bad request'
        } catch (errors) {
            logger.info("## catch ## Error while Retrieving query result from DB: " + errors);
            let err = new error("400", "Bad request", "Invalid request");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(500).json(output)
        }
    },
    updateGCphonenumber: function (req, res, next) {
        logger.info("## VP ## => Updating GC Phone number for GC :");
        let output = {};
        let body = req.body || null
        let userid = body?.user_id || null
        let phone = body?.phone || null
        let resArray = new Array();
        var query = queryFactory.fetchQuery('getGCInfo');
        if (_.isEmpty(userid) || userid == 'undefined' || userid == null) {
            var err = new error("400", "Bad Request", "user_id cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let url = "";
            let params = { userid };
            oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error while updating GC Phone number");
                    logger.info("Error while updating GC Phone number: " + err);
                    resArray.push(err);
                    output.errors = resArray;
                    return res.status(500).json(output);
                } else {
                    if(result.length>0){
                        let gcInfo =  result[0]; 
                        logger.info(outbinds, rowsAffected, result);
                        if(config.vpdbusers == "N"){
                            url = `${config.vpuserServiceUrl}/vendoruser/contact/update?meta_universalid=${gcInfo.CONTACT_UNID}`;
                        }else{
                            url = `${config.vpuserServiceUrl}/vendorusernew/contact/update?meta_universalid=${gcInfo.CONTACT_UNID}`;
                        }
                        var args = {
                            parameters: {},
                            data: {
                               "data" :{
                                "fname": gcInfo.FIRST_NAME,
                                "lname": gcInfo.LAST_NAME,
                                "email": gcInfo.EMAIL_ADDRESS,
                                "phone": phone,
                                "contact_unid": gcInfo.CONTACT_UNID,
                                "title": gcInfo.TITLE,
                                "vendor_role": gcInfo.VENDOR_ROLE,
                                "vendor_id": gcInfo.VENDOR_ID
                               }
                            },
                            headers: {
                                "Accept": "application/json",
                                "Content-Type": "application/json"
                            }
                        };
                        restClient.put(url, args, function (data, response) {
                            logger.info("Update phone number in opstracker");
                            if (data && data.fields && data.fields.email) {
                                logger.info(`## VP ## => Phone number updated successfully`);
                                return res.status(200).json({ message : 'GC contact updated successfully in VP' });
                            }  else {
                                logger.info("## VP ## => Something went wrong while updating phone number in opstracker");
                                let err1 = new error("500", "Internal server error", "Internal server error occured while updating phone number in opstracker");
                                resArray.push(err1);
                                output.errors = resArray;
                                res.status(404).json(output);
                            }
                        }, function (err) {
                            logger.info("## VP ## => Something went wrong while updating phone number in opstracker" + err);
                            let err1 = new error("500", "Internal server error", "Internal server error occured while updating phone number in opstracker");
                            resArray.push(err1);
                            output.errors = resArray;
                            res.status(500).json(output);
                        });
                    }else{
                         return res.status(400).json({message : 'No users found for this userid'});
                    }
                }
            });
    },
    updateInvoiceOos: function (req, res, next) {
        logger.info("## VP ## => Updating invoiceOOS flag :");
        let output = {};
        let { poNum, line, sesAction } = req.body || null

        let resArray = new Array();
        let query = queryFactory.fetchQuery('getPmListId');
        if (_.isEmpty(poNum) || poNum == 'undefined' || poNum == null) {
            var err = new error("400", "Bad Request", "poNum cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let params = { po_num: poNum }
        const self = this
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                logger.info("Error while updating invoice OOS flag: " + err);
                err = new error("500", "Internal Server Error", "Error while updating invoice OOS flag");
                resArray.push(err);
                output.errors = resArray;
                return res.status(500).json(output);
            } else {
                if (result.length > 0) {
                    let { PM_LIST_ID, BUYER_EMAIL, MANAGER_EMAIL, PO_NUM, PM_LIST_NAME } = result[0]
                    let updateQuery = queryFactory.fetchQuery('updateInvoiceOOS');
                    params = []
                    line.map(i => {
                        params.push({ LINE: parseInt(i.lineNum).toString(), PM_LIST_ID: PM_LIST_ID })
                    })
                    var options = {
                        autoCommit: true,
                        batchErros: true,
                        bindDefs: {
                            LINE: { type: oracledb.STRING, maxSize: 50 },
                            PM_LIST_ID: { type: oracledb.NUMBER }
                        }
                    }
                    oraUtil.executeMany(updateQuery, params, options, function (err, updateResult) {
                        if (err) {
                            logger.info("Error while updating invoice OOS flag: " + err);
                            err = new error("500", "Internal Server Error", "Error while updating invoice out of seq flag");
                            resArray.push(err);
                            output.errors = resArray;
                            return res.status(500).json(output);
                        } else {
                            console.log(updateResult);
                            logger.info("Rows affected" + updateResult.rowsAffected)
                            if (updateResult.rowsAffected > 0 && sesAction === 'Approved' && config.sendOosEmailNA === 'Y') {
                                logger.info(`Sending Email to requisitioner ${BUYER_EMAIL}, pmListID: ${PM_LIST_ID}`)
                                self.sendEmailToBuyer( BUYER_EMAIL, MANAGER_EMAIL, PO_NUM, PM_LIST_NAME, line , function (data) {
                                    logger.info("Email Sent ");
                                })
                            }
                            return res.status(200).json({ message: 'Invoice out of seq flag updated successfully in VP' });
                        }
                    });
                } else {
                    return res.status(400).json({ message: 'No PM List ID found for this PO' });
                }
            }
        });

    },
    sendEmailToBuyer: function (buyerEmail = null, managerEmail = null, poNum, pmListName, line, callback) {
        let email = config.devDistro.emails || buyerEmail;
        let cc = []
        if (managerEmail !== null && !cc.includes(managerEmail)) {
            cc.push(managerEmail);
        }
        let ccEmail = config.devDistro.emails || cc;

        logger.info("## Invoice out of seq ## - Original email is to " + buyerEmail + ' with cc as ' + managerEmail);
        logger.info("## Invoice out of seq ## - Sending email to " + email + ' and ' + ccEmail + ' in cc ');

        var url = config.oneNotificationEmail.url;
        let lineNum = line.map(i => Number(i.lineNum)).join(',')
        let body = {
            "body": `<p>The SES for purchase order ${poNum} for ${pmListName} having lines ${lineNum} was approved before the work was completed in IOP OpsPortal. This is flagged as a violation of the work order accepted process. Please ensure that the right process is followed going forward.</p>
        `,
            "from": "Vendor Portal",
            "sourceName": "Vendor portal",
            "transactionId": "Transaction_VP_PMService",
            "attachments": [],
            "recipients": [
                email
            ],
            "subject": "Purchase order SES approved before work accepted"
        }

        if (ccEmail) {
            body.cc = ccEmail === config.devDistro.emails ? [ccEmail] : ccEmail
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
            logger.info("## Invoice out of seq ## - Email sent" + resp);
            logger.info('PM  mail sent');
            callback(data)
        }, function (err) {
            logger.debug("## Invoice out of seq ## -  Something went wrong while sending email for " + buyerEmail + ' : ' + err);
            callback(err)
        });
    }
};

/**
 * This function prepares the DB params suitable for sql query to be executed.
 * @param {*} projectDetails 
 * @returns 
 */
const prepareProjectDetailsDBParams = (projectDetails = {}) => {
    let params = {};
    params.siteid = projectDetails.siteid ? projectDetails.siteid : '';
    params.site_unid = projectDetails.site_unid ? projectDetails.site_unid : '';
    params.sitename = projectDetails.sitename ? projectDetails.sitename : '';
    params.proj_number = projectDetails.proj_number ? projectDetails.proj_number : '';
    params.project_name = projectDetails.project_name ? projectDetails.project_name : '';
    params.project_type = projectDetails.project_type ? projectDetails.project_type : '';
    params.project_status = projectDetails.project_status ? projectDetails.project_status : '';
    params.ps_loc_code = projectDetails.ps_loc_code ? projectDetails.ps_loc_code : '';
    params.field_engineer_id = projectDetails.field_engineer_id ? projectDetails.field_engineer_id : '';
    params.field_engineer = projectDetails.field_engineer ? projectDetails.field_engineer : '';
    params.manager_id = projectDetails.manager_id ? projectDetails.manager_id : '';
    params.manager = projectDetails.manager ? projectDetails.manager : '';
    params.project_initiative = projectDetails.project_initiative && projectDetails.project_initiative.length ? projectDetails.project_initiative.join(',') : '';
    params.market = projectDetails.market ? projectDetails.market : '';
    params.submarket = projectDetails.submarket ? projectDetails.submarket : '';
    return params;
}
