var queryFactory = require('../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb = require('oracledb');

module.exports = {

    testdetails: function (query, params, output, resAponseArr, callback) {
        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving Device Test Details");
                logger.debug("Error in retriving DeviceTestDetails: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                callback(output, err)
            }
            else {
                var Details = []
                for (var i = 0; i < result.length; i++) {

                    Details.push(result[i]);
                }

                logger.info("Getting all Device Test Details:");




                details = {}
                firmware_upgrade = [];
                server_status = [];
                details['project_num'] = params.PROJECT_ID;
                ping_test = [];


                for (var i = 0; i < Details.length; i++) {
                    if (Details[i]['DEVICE_TEST_TYPE'] == 'ping_test') {
                        if (Details[i]['DEVICE_BAND_TYPE'].split(',').length == 2 && Details[i]['DEVICE_TEST_TYPE'].length == 2) {
                            details['vdu_type'] = "combo";
                            ping_test = [{
                                "vdu_active": Details[i]['DEVICE_VDU_ACTIVE'],
                                "status": (Details[i]['DEVICE_TEST_STATUS'].split(',')[0]) ? Details[i]['DEVICE_TEST_STATUS'].split(',')[0] : '',
                                "vdu_type": (Details[i]['DEVICE_BAND_TYPE'].split(',')[0]) ? Details[i]['DEVICE_BAND_TYPE'].split(',')[0] : '',
                                "vdu_id": "",
                                "oam_gw_ip": "",
                                "triggered_on": Details[i]['CREATED_DATE'],
                                "iLoIp": "",
                                "user_id": "",
                                "user_name": "",
                                "user_type": "",
                                "vendor_company": Details[i]['VENDOR_COMPANY'],
                                "vendor_id": Details[i]['VENDOR_ID'],
                                "log": Details[i]['DEVICE_TEST_RESULT']
                            },
                            {
                                "vdu_active": Details[i]['DEVICE_VDU_ACTIVE'],
                                "vdu_id": "",
                                "status": (Details[i]['DEVICE_TEST_STATUS'].split(',')[1]) ? Details[i]['DEVICE_TEST_STATUS'].split(',')[1] : '', //passed or failed
                                "vdu_type": (Details[i]['DEVICE_BAND_TYPE'].split(',')[1]) ? Details[i]['DEVICE_BAND_TYPE'].split(',')[1] : '',
                                "triggered_on": Details[i]['CREATED_DATE'],
                                "oam_gw_ip": "",
                                "iLoIp": "",
                                "user_id": "",
                                "user_name": "",
                                "user_type": "",
                                "vendor_company": Details[i]['VENDOR_COMPANY'],
                                "vendor_id": Details[i]['VENDOR_ID'],
                                "log": Details[i]['DEVICE_TEST_RESULT']
                            }]
                        }
                        else if (Details[i]['DEVICE_BAND_TYPE'].split(',').length == 1) {
                            details['vdu_type'] = Details[i]['DEVICE_BAND_TYPE'];
                            ping_test = [{
                                "vdu_active": "",
                                "status": Details[i]['DEVICE_TEST_STATUS'],
                                "vdu_type": Details[i]['DEVICE_BAND_TYPE'],
                                "vdu_id": "",
                                "oam_gw_ip": "",
                                "triggered_on": Details[i]['CREATED_DATE'],
                                "iLoIp": "",
                                "user_id": "",
                                "user_name": "",
                                "user_type": "",
                                "vendor_company": Details[i]['VENDOR_COMPANY'],
                                "vendor_id": Details[i]['VENDOR_ID'],
                                "log": Details[i]['DEVICE_TEST_RESULT']
                            }]
                        }
                    }

                    if (Details[i]['DEVICE_TEST_TYPE'] == 'firmware_upgrade') {
                        firmware_upgrade.push({
                            "vdu_active": "",
                            "vdu_id": "",
                            "status": Details[i]['DEVICE_TEST_STATUS'], //passed or failed
                            "vdu_type": Details[i]['DEVICE_BAND_TYPE'],
                            "triggered_on": Details[i]['CREATED_DATE'],
                            "oam_gw_ip": "",
                            "iLoIp": "",
                            "user_id": "",
                            "user_name": "",
                            "user_type": "",
                            "vendor_company": Details[i]['VENDOR_COMPANY'],
                            "vendor_id": Details[i]['VENDOR_ID'],
                            "log": Details[i]['DEVICE_TEST_RESULT']
                        })
                    }
                    if (Details[i]['DEVICE_TEST_TYPE'] == 'server_status') {
                        server_status.push({
                            "enodeb_model": "",
                            "enodeb_num": "",
                            "test_status": Details[i]['DEVICE_TEST_STATUS'],
                            "user_id": "",
                            "user_name": "",
                            "triggered_on": Details[i]['CREATED_DATE'],
                            "vdu_type": Details[i]['DEVICE_BAND_TYPE'],
                            "vendor_company": Details[i]['VENDOR_COMPANY'],
                            "vendor_id": Details[i]['VENDOR_ID'],
                            "log": Details[i]['DEVICE_TEST_RESULT']
                        },
                        )
                    }
                }


                details['ping_test'] = ping_test;
                details['firmware_upgrade'] = firmware_upgrade;
                details['server_status'] = server_status;
                //data = details
                return callback(details, null)
            }

        });


    },
    deviceConfigView: function (req, res, next) {
        logger.info('## device test history details for a project')
        let output = {}
        let resArray = new Array();
        let requestId = req.params.requestId;
        let configData = {}
        if (_.isEmpty(requestId) || requestId == 'undefined' || requestId == 'null') {
            logger.info("## PROJ_NUM ## => get request cannot be null/undefined");
            var err = new error("400", "Bad Request", "get request cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        var url = config.iopServiceUrl + `/samsungcfg/request/${requestId}/config/view`;
        console.log(url)
        var args = {
            params: {
                "request_id": requestId
            }
        }
        restClient.get(url, args, function (data, response) {
            logger.info("## DeviceHistoryData ## =>Hisotry data Retrieved :");
            console.log(data)
            if (data) {
                configData = data
                res.status(200).json(configData);

            } else {
                logger.info(`## Test ## => Error while getting config data for ${requestId}`);
                let err = new error('500', 'Internal Server Error', `Server Error while getting config data ${requestId} `);
                resArray.push(err);
                output.errors = resArray;
                return res.status(500).json(output);
            }
        }, function (err) {
            logger.info("## Test ## => Something went wrong while getting Hisotry Details");
            let err1 = new error("500", "Internal server error", "Internal server Error while getting Hisotry data");
            resArray.push(err1);
            output.errors = resArray;
            return res.status(500).json(output);
        });



    },
    deviceTestHistory: function (req, res, next) {
        logger.info('## device test history details for a project')
        let output = {}
        let resArray = new Array();
        let project_num = req.query.project_num;
        let test_type = req.query.test_type;
        let vdu_type = req.query.vdu_type;
        deviceHistoryData = {}
        if (_.isEmpty(project_num) || project_num == 'undefined' || project_num == 'null') {
            logger.info("## PROJ_NUM ## => project_num cannot be null/undefined");
            var err = new error("400", "Bad Request", "project_num cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(test_type) || test_type == 'undefined' || test_type == 'null' || (test_type != 'ping_test' && test_type != 'server_status')) {
            logger.info("## test_type ## => test_type cannot be null/undefined");
            var err = new error("400", "Bad Request", "test_type cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(vdu_type) || vdu_type == 'undefined' || vdu_type == 'null') {
            logger.info("## PROJ_NUM ## => vdu_type cannot be null/undefined");
            var err = new error("400", "Bad Request", "vdu_type cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        var url = config.iopProjectServiceUrl + `/siteintegration/hardware/reachability/test/history?project_num=${project_num}&test_type=${test_type}&vdu_type=${vdu_type}`;
        console.log(url);
        var args = {
            params: {
                "project_num": project_num,
                "test_type": test_type,
                "vdu_type": vdu_type
            }
        }
        restClient.get(url, args, function (data, response) {
            logger.info("## DeviceHistoryData ## =>Hisotry data Retrieved :");
            console.log(data)
            if (data && data['test_type'] && data['test_type'] == test_type) {
                deviceHistoryData = data
                res.status(200).json(deviceHistoryData);

            } else {
                logger.info(`## Test ## => Error while getting Hisotry data for ${project_num}`);
                let err = new error('500', 'Internal Server Error', `Server Error while getting History data ${project_num} `);
                resArray.push(err);
                output.errors = resArray;
                return res.status(500).json(output);
            }
        }, function (err) {
            logger.info("## Test ## => Something went wrong while getting Hisotry Details");
            let err1 = new error("500", "Internal server error", "Internal server Error while getting Hisotry data");
            resArray.push(err1);
            output.errors = resArray;
            return res.status(500).json(output);
        });


    },
    deviceTestDetails: function (req, res, next) {
        logger.info('## siteIntegration details for a project')
        let output = {};
        let resArray = new Array();
        let project_num = req.params.projectnum;
        let stat = 'Y'
        data = {};
        let self = this
        let VPTestDetails = {}
        let IOPTestDetails = {}


        var url = config.iopProjectServiceUrl + `/siteintegration/project_num/${project_num}/hardware/reachability/details`;
        if (_.isEmpty(project_num) || project_num == 'undefined' || project_num == 'null') {
            logger.info("## PROJ_NUM ## => get request cannot be null/undefined");
            var err = new error("400", "Bad Request", "get request cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        async.series([
            (callback) => {
                var args = {
                    parameters: {
                        "project_num": project_num
                    }
                }
                restClient.get(url, args, function (data, response) {
                    logger.info("## DeviceTestDetails ## =>Test data Retrieved :");
                    console.log(data)
                    if (data && data['project_num'] && data['project_num'] == project_num) {
                        data['vdu_type'] = data['ping_test'] && data['ping_test'].length > 1 ? 'combo' : data['ping_test'] && data['ping_test'].length > 0 ? data['ping_test'][0]['vdu_type'] : ''
                        // for (let i = 0; i < data['ping_test'].length > 0; i++) {
                        //     data['ping_test'][i]['triggered_on'] = moment(data['ping_test'][i]['triggered_on']).subtract(6, 'hours').format('YYYY-MM-DD HH:mm:ss');
                        // }
                        // for (let i = 0; i < data['server_status'].length > 0; i++) {
                        //     data['server_status'][i]['triggered_on'] = moment(data['server_status'][i]['triggered_on']).subtract(6, 'hours').format('YYYY-MM-DD HH:mm:ss');
                        // }
                        IOPTestDetails = data
                        callback();
                    } else {
                        logger.info(`## Test ## => Error while getting Test data for ${project_num}`);
                        let err = new error('500', 'Internal Server Error', `Server Error while getting Test data ${project_num} `);
                        resArray.push(err);
                        output.errors = resArray;
                        // return res.status(500).json(output);
                        callback(err);
                    }
                }, function (err) {
                    logger.info("## Test ## => Something went wrong while getting Test Details");
                    let err1 = new error("500", "Internal server error", "Internal server Error while getting Test data");
                    resArray.push(err1);
                    output.errors = resArray;
                    // return res.status(500).json(output);
                    callback(err);
                });

            },
            // (callback) => {
            //     var args = {
            //         parameters: { "projectnum": project_num },
            //     };
            //     params = {
            //         PROJECT_ID: project_num,
            //         TEST_ACTIVE: stat
            //     }
            //     let query = queryFactory.fetchQuery('getDeviceTestDetail');
            //     self.testdetails(query, params, output, resArray, function (data, err) {
            //         console.log(data);
            //         if (data) {
            //             VPTestDetails = data;
            //             callback();
            //         }
            //         else {
            //             callback();
            //         }
            //     })
            // },
            // (callback) => {
            //     console.log('####' + VPTestDetails);
            //     let UpdateStatus = ''
            //     if (VPTestDetails['ping_test'].length > 0 && IOPTestDetails['ping_test'].length > 0) {
            //         if (VPTestDetails['ping_test'].length == IOPTestDetails['ping_test'].length) {
            //             if (VPTestDetails['ping_test'][0]['status'] !== IOPTestDetails['ping_test'][0]['status'] || VPTestDetails['ping_test'][1]['status'] !== IOPTestDetails['ping_test'][1]['status']) {
            //                 UpdateStatus = `${IOPTestDetails['ping_test'][0]['status']},${IOPTestDetails['ping_test'][1]['status']}`;
            //                 let query = queryFactory.fetchQuery('updateTestStatus');
            //                 // query = query + ' AND DEVICE_BAND_TYPE=:DEVICE_BAND_TYPE'
            //                 let params = {
            //                     PROJECT_ID: project_num,
            //                     DEVICE_TEST_STATUS: UpdateStatus,
            //                     TEST_TYPE: 'ping_test',
            //                 }
            //                 oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {

            //                     if (err) {
            //                         err = new error("400", "Not Found", "Error getting while updating the data");
            //                         logger.info("Error getting while updating the data for given test type : " + err);
            //                         resArray.push(err);
            //                         output.errors = resArray;
            //                         callback(err)
            //                     }
            //                     else {
            //                         logger.info('updating the device test_active ')
            //                         output['updatedevicetest'] = { result, outBinds, rowsAffected };
            //                         callback()
            //                     }
            //                 });
            //             }
            //             else {
            //                 callback();
            //             }
            //         }
            //         else {
            //             callback();
            //         }



            //     }
            //     else {
            //         logger.info('no updation required');
            //         callback();
            //     }
            // }

        ], (err, result) => {
            if (err) {
                output.errors = resArray;
                return res.status(500).json(output);
            } else {
                return res.status(200).json(IOPTestDetails);
            }
        })

    },
    createDeviceTestRequest: function (req, res, next) {
        logger.info('## Creating Device Test request');
        let output = {};
        let resArray = new Array();
        let deviceReq = (req.body && req.body.deviceReqBody) || null;
        let deviceTestData = {};
        let deviceTestRes = {};
        let stat = 'N';
        let test_active = 'Y';
        let self = this;
        var url = config.iopProjectServiceUrl + `/siteintegration/hardware/reachability/test`;
        let { test_type, project_id, user_id, user_name, vendor_id, vendor_company, device_bandId } = deviceReq;
        let vdu_type = deviceReq.band_type ? deviceReq.band_type : ''
        let geturl = config.iopProjectServiceUrl + `/siteintegration/project_num/${project_id}/hardware/reachability/details`
        let PostTest = {}
        let ProjectTestDetails = {}


        if (_.isEmpty(deviceReq) || deviceReq == 'undefined' || deviceReq == 'null') {
            logger.info("## IOP ## => Post request cannot be null/undefined");
            var err = new error("400", "Bad Request", "Post request cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        async.series([
            (callback) => {
                logger.info(`## IOP ## => Post Call to IOP for ${project_id}`);
                if (_.isEmpty(project_id) || project_id == 'undefined' || project_id == 'null') {
                    logger.info("## IOP ## => project_num cannot be null/undefined");
                    var err = new error("400", "Bad Request", "project_id cannot be null/undefined");
                    resArray.push(err);
                    output.errors = resArray;
                    return res.status(400).json(output);
                }
                if (_.isEmpty(test_type) || test_type == 'undefined' || test_type == 'null') {
                    logger.info("## IOP ## => test_type cannot be null/undefined");
                    var err = new error("400", "Bad Request", "test_type cannot be null/undefined");
                    resArray.push(err);
                    output.errors = resArray;
                    return res.status(400).json(output);
                }
                if (device_bandId) {
                    postbody = {
                        'test_type': test_type,
                        'project_num': project_id,
                        'user_id': user_id,
                        'user_name': user_name,
                        'vdu_type': vdu_type,
                        'vendor_id': vendor_id,
                        'vendor_company': vendor_company,
                        'vdu_id': device_bandId
                    }
                }
                else {
                    postbody = {
                        'test_type': test_type,
                        'project_num': project_id,
                        'user_id': user_id,
                        'user_name': user_name,
                        'vdu_type': vdu_type,
                        'vendor_id': vendor_id,
                        'vendor_company': vendor_company,

                    }

                }
                var args = {
                    data: postbody,
                    json: true,
                    headers: {
                        'Content-Type': 'application/json'
                    }
                }
                restClient.post(url, args, function (data, response) {
                    logger.info("## PostData ## => Device Test details :");
                    logger.info(`##=>${args}`)

                    console.log('#######', data)
                    if (data && data['project_num'] && data['project_num'] == project_id) {
                        logger.info('## Response Post Device Test: ', data)
                        callback();
                    } else if (data && data['errors'] && data['errors'].length > 0 && data['errors'][0]) {
                        logger.info('## Error response for Post Device Test: ', data)
                        let err = new error(data['errors'][0]['status'], data['errors'][0]['title'], data['errors'][0]['detail']);
                        resArray.push(err);
                        output.errors = resArray;
                        return res.status(data['errors'][0]['status']).json(output);
                    }
                    else {
                        logger.info(`## Test ## => Error while posting Device Test data for ${project_id}`);
                        let err = new error('500', 'Internal Server Error', `Server Error while posting Test data ${project_id} `);
                        resArray.push(err);
                        output.errors = resArray;
                        return res.status(500).json(output);
                    }
                }, function (err) {
                    logger.debug("## IOP ## => Something went wrong while posting the data ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while requesting the data");
                    resArray.push(err1);
                    output.errors = resArray
                    return res.status(500).json(output)
                })

            },
            (callback) => {
                var args = {
                    parameters: {
                        "project_num": project_id
                    }
                }
                restClient.get(geturl, args, function (data, response) {
                    logger.debug("## DeviceTestDetails ## =>Test data Retrieved :");
                    if (data && data['project_num'] && data['project_num'] == project_id) {
                        data['vdu_type'] = data['ping_test'] && data['ping_test'].length > 1 ? 'combo' : data['ping_test'] && data['ping_test'].length > 0 ? data['ping_test'][0]['vdu_type'] : ''
                        ProjectTestDetails = data
                        callback();
                    } else {
                        logger.info(`## Test ## => Error while getting Test data for ${project_id}`);
                        let err = new error('500', 'Internal Server Error', `Server Error while getting Test data ${project_num} `);
                        resArray.push(err);
                        output.errors = resArray;
                        return res.status(500).json(output);
                    }
                }, function (err) {
                    logger.info("## Test ## => Something went wrong while getting Test Details");
                    let err1 = new error("500", "Internal server error", "Internal server Error while getting Test data");
                    resArray.push(err1);
                    output.errors = resArray;
                    return res.status(500).json(output);
                });

            },
            // (callback) => {

            //     params = {
            //         PROJECT_ID: project_id,
            //         TEST_ACTIVE: test_active
            //     }

            //     let query = queryFactory.fetchQuery('getDeviceTestDetail');
            //     self.testdetails(query, params, output, resArray, function (data, err) {
            //         if (data) {
            //             deviceTestRes['deviceTestResult'] = data;
            //             callback();
            //         }
            //         else {
            //             callback();
            //         }
            //     })
            // },
            // (callback) => {
            //     if (deviceTestRes['deviceTestResult']) {
            //         if (deviceReq.test_type == 'ping_test') {
            //             if (deviceTestRes['deviceTestResult'][deviceReq.test_type].length > 0) {
            //                 let query = queryFactory.fetchQuery('updateTestActive');
            //                 let params = {
            //                     PROJECT_ID: project_id,
            //                     TEST_ACTIVE: stat,
            //                     TEST_TYPE: test_type,

            //                 }

            //                 oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
            //                     if (err) {
            //                         err = new error("400", "Not Found", "Error getting while updating the data");
            //                         logger.debug("Error getting while updating the data for given test type : " + err);
            //                         resArray.push(err);
            //                         output.errors = resArray;
            //                         callback(err)
            //                     }
            //                     else {
            //                         logger.info('updating the device test_active ')
            //                         output['updatedevicetest'] = { result, outBinds, rowsAffected };
            //                         callback()
            //                     }
            //                 });
            //             }
            //             else {
            //                 logger.info('post the device test')
            //                 callback();
            //             }
            //         }
            //         else {

            //             if (deviceTestRes['deviceTestResult'][deviceReq.test_type].length > 0) {
            //                 for (let i = 0; i < deviceTestRes['deviceTestResult'][deviceReq.test_type].length; i++) {
            //                     console.log(deviceTestRes['deviceTestResult'][deviceReq.test_type][i]['vdu_type'] + '#######')
            //                     if (deviceTestRes['deviceTestResult'][deviceReq.test_type][i]['vdu_type'] == deviceReq.band_type) {
            //                         let query = queryFactory.fetchQuery('updateTestActive');
            //                         query = query + ' AND DEVICE_BAND_TYPE=:DEVICE_BAND_TYPE'
            //                         let params = {
            //                             PROJECT_ID: project_id,
            //                             TEST_ACTIVE: stat,
            //                             TEST_TYPE: test_type,
            //                             DEVICE_BAND_TYPE: vdu_type
            //                         }

            //                         oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {

            //                             if (err) {
            //                                 err = new error("400", "Not Found", "Error getting while updating the data");
            //                                 logger.debug("Error getting while updating the data for given test type : " + err);
            //                                 resArray.push(err);
            //                                 output.errors = resArray;
            //                                 callback(err)
            //                             }
            //                             else {
            //                                 logger.info('updating the device test_active ')
            //                                 output['updatedevicetest'] = { result, outBinds, rowsAffected };
            //                                 callback()
            //                             }
            //                         });
            //                     }
            //                 }
            //             }
            //             else {
            //                 logger.info('post the device test')
            //                 callback();
            //             }
            //         }
            //     }
            // },

            (callback) => {
                let get_status = '';
                let get_vdu_active = '';
                let get_vdu_log = '';
                let get_vdu_id = '';
                let ping_test_vdu = '';

                if (ProjectTestDetails[test_type] && ProjectTestDetails[test_type].length > 0) {

                    for (let i = 0; i < ProjectTestDetails[test_type].length; i++) {
                        if (test_type != 'ping_test') {
                            if (ProjectTestDetails[test_type][i]['vdu_type'] == vdu_type) {
                                get_status = ProjectTestDetails[test_type][i]['test_status'];
                                get_vdu_log = ProjectTestDetails[test_type][i]['log'];
                                break;
                            }
                        } else {
                            get_status = get_status + ProjectTestDetails[test_type][i]['status'] + ',';
                            get_vdu_active = get_vdu_active + ProjectTestDetails[test_type][i]['vdu_active'] + ',';
                            get_vdu_log = get_vdu_log + ProjectTestDetails[test_type][i]['log'] + '^';
                            get_vdu_id = get_vdu_id + ProjectTestDetails[test_type][i]['vdu_id'] + '^';
                        }
                    }
                }

                let query = queryFactory.fetchQuery('insertDeviceTestReqData');
                let params = {
                    DEVICE_REQUEST_TYPE: deviceReq.request_type,
                    DEVICE_TEST_TYPE: test_type,
                    SITE_TYPE: deviceReq.site_type,
                    SITE_UNID: deviceReq.site_unid,
                    DEVICE_BAND_TYPE: test_type && ProjectTestDetails['vdu_type'] && ProjectTestDetails['vdu_type'] == 'combo' && test_type == 'ping_test' ? 'LS3,LS6' : ProjectTestDetails['vdu_type'],
                    DEVICE_BAND_ID: get_vdu_id,
                    DEVICE_TEST_STATUS: get_status,
                    DEVICE_TEST_RESULT: get_vdu_log,
                    PROJECT_ID: project_id,
                    MARKET: deviceReq.market,
                    VENDOR_ID: vendor_id,
                    VENDOR_COMPANY: vendor_company,
                    VENDOR_USER_ID: user_id,
                    VENDOR_USER_NAME: user_name,
                    DEVICE_VDU_ACTIVE: get_vdu_active,
                    SUB_MARKET: deviceReq.submarket,
                    CREATED_BY: deviceReq.created_by,
                }

                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error creating the device test request");
                        logger.error("Error creating the device test request: " + err);
                        callback(err);
                    }
                    else {
                        logger.info("Inserting the device test request data");
                        output['insertDeviceTestToVP'] = { result, outBinds, rowsAffected };
                        callback();
                    }
                }, { autoCommit: true, rollbackNeeded: true });

            },
        ], (err, result) => {
            if (err) {
                output.errors = resArray;
                return res.status(500).json(output);
            } else {
                output.deviceTestRequest = ProjectTestDetails;
                return res.status(200).json(output);
            }
        });

    },

    getvduStepStatus: function (req, res, next) {
       
        logger.info("##Vendor portal## - Getting polling Status");
        let projectId = req.query.projectId || null;
        let vduId = req.query.vduId || null;
        let siteunid= req.query.siteunid || null;
        let siteName = req.query.siteName || null;
        let vendorId =req.query.vendorId || null;
        let vendorName = req.query.vendorName || null;
        let self = this;
        var query = queryFactory.fetchQuery('getPollingDataVDU');
        if(vduId){
            query += ` and VDU_ID = ${vduId}`;
        }
        query += ` order by executed_on desc`;

        let output = {};
        let resArray = new Array();
        let data = {}
        if (_.isEmpty(projectId) || projectId == 'undefined' || projectId == 'null') {
            logger.debug("## IOP ## => Required field Project Id cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field Project Id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
       
     new Promise((resolve, reject) => {
            let params = {};
            params.projectId = projectId;
        
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error while getting vdu data");
                logger.info("Error while getting vdu data: " + err);
                resArray.push(err);
                output.errors = resArray;
                reject(output);
            } else {
                console.log("result",result)
                logger.info(outbinds, rowsAffected, result)
                if(result && result.length > 0){
                    let passResp = {
                           "request_id" :  result[0].REQUEST_ID,
                            "du_id": vduId,
                            "project_id": projectId,
                            "siteunid": siteunid,
                            "siteName": siteName,
                            "vendorId": vendorId,
                            "vendorName": vendorName
                    }
                    self.upsertVduData(passResp, false, res);
                }
                else{
                   return res.status(200).json({"stepStatus":[]})
                }
            }
        });
           }).catch(function(err){
           return res.status(500).json(err);
        });

        },

    vduValidationReplacement: function (req, res, next) {
            logger.info('##Vendor portal## - VDU validation and replacement');
            var url = config.iopServiceUrl+`/samsungcfg/misc/tool5g4g`;
            
            let payload = (req.body && req.body.vduReqBody) || null;
            let siteName = req.query.siteName || null;
            let siteunid = req.query.siteunid || null;
            let vendorId = req.query.vendorId || null;
            let vendorName = req.query.vendorName || null;
            let user_id = payload && payload.user_id;
            let configType = payload.cfg_request.config_type;
            let du_id = payload.cfg_request.sel_config[0].du_id;
            let project_id = payload.cfg_request.sel_config[0].project_id;
            let output = {};
            let resArray = new Array();
            let postResponse ={};
            let self = this;
    
            if (_.isEmpty(payload) || _.isEmpty(user_id) || _.isEmpty(configType) || _.isEmpty(du_id) || _.isEmpty(project_id)) {
                logger.debug("## IOP ## => Request body cannot be null/undefined");
                var err = new error("400", "Bad Request", "All fields are mandatory, cannot be null/undefined");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
    
            var args = {
                data: payload,
                parameters: {},
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                }
            };
    
          
    
           new Promise((resolve, reject) => {
                restClient.post(url, args, function (data, response) {
                    logger.info("##vdu validation##- vdu validation check");
                    if (data && data.errors) {
                        logger.info("## vdu validation ## => Error while sending vdu validation details");
                        let err = new error('500', 'Internal Server Error', "Error while sending vdu info data ");
                        resArray.push(err);
                        output.errors = data["errors"];
                        return res.status(500).json(output);
                        
                    }
                    else {
                        postResponse =  {...data, du_id, project_id, siteName, siteunid, vendorId, vendorName};

                        self.upsertVduData(postResponse, false,res);
                       
                 
                    }
                });
            })
            .catch((err) => {
                logger.debug("## Sector Info ## => Something went wrong while sending vdu info data ");
                let errr = new error("500", "Internal server error", "Internal server Error while sending vdu validation info");
                resArray.push(errr);
                output.errors = resArray;
                return res.status(500).json(output);
    
            })
    
    
        },


    upsertVduData: function(postResponse, isCron, res){
 
        logger.info("##Vendor portal## - Getting Step Status");
        let requestId = (postResponse && postResponse.request_id) || null;
        let vduId =  (postResponse && postResponse.du_id) || null;
        let projectId = (postResponse && postResponse.project_id) || null;
        let siteunid = (postResponse && postResponse.siteunid) || null;
        let siteName = (postResponse && postResponse.siteName) || null;
        let vendorId = (postResponse && postResponse.vendorId) || null;
        let vendorName = (postResponse && postResponse.vendorName) || null;
      
        var url =  config.iopServiceUrl+`/samsungcfg/request/${requestId}/execs`;
        
        var query = queryFactory.fetchQuery('upsertvduDetails');
        let output = {};
        let resArray = new Array();
        let data = {}
        if (!requestId || requestId == 'undefined' || requestId == 'null') {
            logger.debug("## IOP ## => Required field Request Id cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field Request Id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
       

     let promise1 =
         new Promise((resolve, reject) => {
        var args = {
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Content-Type": "application/json"
			}
		};
            restClient.get(url, args, function (data, response) {
                logger.info("##Step Status##-Get details of Request Id");
                if (data && data.errors) {
                    logger.info("## Step Status ## => Error while getting Step Status");
                    let err = new error('500', 'Internal Server Error', "Error while getting step status data");
                    resArray.push(err);
                    output.errors = data["errors"];
                    reject(output);
                }
                else {
                    let step_status_resp = {};
                    step_status_resp["step_status"] = data;
                    step_status_resp["step_status"].vdu_id = vduId;
                    resolve(step_status_resp);
                }
            });
           });
        
    function promise2(stepstatus){ 
            return new Promise((resolve, reject) => {
            if(stepstatus && stepstatus.step_status){

            let step_status = stepstatus.step_status;
            let execInfo = step_status.exec_info

            for(let i = 0; i < execInfo.length; i++){
            let params = {}
            params.requestId = step_status.request_id
            params.job_desc = step_status.job_desc
            params.exec_id = execInfo[i].exec_id
            params.status = execInfo[i].status
            params.description = execInfo[i].description
            params.action_name = execInfo[i].action_name
            params.executed_on = execInfo[i].executed_on
            params.vdu_id = vduId
            params.projectId = projectId
            params.siteunid = siteunid || null
            params.siteName = siteName || null
            params.vendorId = vendorId || null
            params.vendorName = vendorName || null
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("Error while updating data: " + err);
                        data['updateResponse'] = "Error while updating data" 
                        resolve(data);

                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        data['updateResponse'] = "SUCCESS";
                        resolve(data);
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            }
        }else{
            data['updateResponse'] = "FAILURE" 
            resolve(data);
        }
           });
        }


        async function returnJson(){
            try{
                let stepStatus = {};
                let stepstatus = await promise1;
                let resp = await promise2(stepstatus);
                stepStatus["step_status"] = stepstatus.step_status;
                stepStatus["updateResponse"] = resp.updateResponse;
                if(isCron){
                   return logger.info('###VDU Cron SUCCESS###')
                }
                else 
                return res.status(200).json({stepStatus})

            }catch(err){
                if(isCron)
                return logger.info('###VDU Cron ERROR###');
                else
                return res.status(500).json(err)
            }
           
        }
       returnJson();
        
         }

};
