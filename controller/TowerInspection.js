var queryFactory = require('../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb = require('oracledb');
let createInspectionPDF = require('../util/pdfMake')
let CommonController = require('./CommonController')
var formFileUploadUtil = require('../util/formFileUploadUtil');

module.exports = {

    getAttributesDataForTowerInspection: function (req, res, next) {
        logger.info("##Tower inspection## - Getting Tower attribute info with ref data");
        let query = '';
        let responseArr = new Array();
        let pmListItemId = req.query.pmListItemId || null;
        let pmListId = req.query.pmListId || null;
        let submarket = req.query.submarket || null;
        let pmTypeId = req.query.pmTypeId || null;
        let unid = req.query.unid || null;
        let pmTypeName = null;
        let output = {};
        let params = [];

        if (_.isEmpty(pmListItemId) || pmListItemId == 'undefined' || pmListItemId == 'null') {
            let err = new error("400", "Bad Request", "Required param pmListItemId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == 'null') {
            var err = new error("400", "Bad Request", "Required param submarket cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(unid) || unid == 'undefined' || unid == 'null') {
            var err = new error("400", "Bad Request", "Required param unid cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(pmTypeId) || pmTypeId == 'undefined' || pmTypeId == 'null') {
            let err = new error("400", "Bad Request", "Required param pmTypeId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        } else {
            pmTypeName = pmPOTypeRefData.find(i => i.PM_TYPE_ID == pmTypeId * 1)
            pmTypeName = pmTypeName.EQUIPMENT_TYPE
        }

        async.series([
            function (callback) {
                query = queryFactory.fetchQuery('getCompletedTowerInspectionData')
                params = { pmListItemId, pmListId }

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving completed tower inspection data");
                        logger.debug("Error in retriving completed tower inspection data: " + err);
                        callback(err);
                    }
                    else {
                        let attributeData = [];
                        for (let i = 0; i < result.length; i++) {
                            attributeData.push(result[i]);
                        }
                        logger.debug("Getting all completed tower inspection data:" + attributeData);
                        output['towerAttributeData'] = attributeData;
                        if (attributeData.length > 0 && attributeData[0].OPSTRACKER_UNID) {
                            let url = config.opsTrackerService.recordurl;
                            let args = {
                                parameters: {
                                    recordtype: "c2towerinspection",
                                    meta_universalid: attributeData[0].OPSTRACKER_UNID,
                                    retrieve: '*',
                                    retrieveformat: 'simple'
                                },
                                headers: {
                                    "Accept": "application/json",
                                    "Authorization": config.app.authHeader,
                                    "Content-Type": "application/json"
                                }
                            };

                            restClient.get(url, args, function (data, response) {
                                logger.info("## Tower/Opstracker ## => Getting opstracker tower inspection data " + attributeData[0].OPSTRACKER_UNID)
                                if (data && data.fields) {
                                    output['towerAttributeDataFromOpstracker'] = JSON.parse(JSON.stringify(data.fields));
                                    callback();
                                } else {
                                    logger.debug("## IOP ## => No data found for tower unid ");
                                    let err = new error('500', 'Internal Server Error', "Server has not returned tower unid data");
                                    responseArr.push(err);
                                    output.errors = responseArr;
                                    callback(err);
                                }
                            })
                        } else {
                            output['towerAttributeDataFromOpstracker'] = null;
                            callback();
                        }
                    }
                });
            },
            function (callback) {
                if (output['towerAttributeDataFromOpstracker'] && output['towerAttributeDataFromOpstracker']['meta_universalid']) {
                    var url = config.opsTrackerService.getAttachmentsInfo;
                    var args = {
                        parameters: {
                            unid: output['towerAttributeDataFromOpstracker']['meta_universalid']
                        },
                        headers: {
                            "Accept": "application/json",
                            "Authorization": config.app.authHeader,
                            "Content-Type": "application/json"
                        }
                    };

                    restClient.get(url, args, function (data, response) {
                        logger.debug("## Opstracker ## =>attachemnts data Retrived :");
                        if (data && data.resultmessage == 'Success' && data.data && data.data.listitems) {
                            output['attachmentList'] = data.data.listitems;
                            callback();
                        } else {
                            logger.debug("## Opstracker ## => Error while getting attachments data ");
                            let err = new error('500', 'Internal Server Error', "Server Error while getting attachments data");
                            responseArr.push(err);
                            output.errors = responseArr;
                            callback(err);
                        }
                    }, function (err) {
                        logger.debug("## Opstracker ## => Something went wrong while getting attachments data ");
                        let err1 = new error("500", "Internal server error", "Internal server Error while getting attachments data");
                        responseArr.push(err1);
                        output.errors = responseArr;
                        callback(err);
                    });
                } else {
                    output['attachmentList'] = [];
                    callback();
                }
            },
            function (callback) {
                logger.info("Getting all tower inspection Ref Data");
                query = queryFactory.fetchQuery('getPMTypesRefConfigData');
                params = { id: pmTypeId };
                type = "Minor Maintenance,Inspection,TOWER_TYPE,Tower Foundation Measurements";
                query += ` and ATTRIBUTE_TYPE in (`;
                type.split(',').forEach((i, ind) => query += `'${i}'` + (ind < type.split(',').length - 1 ? ',' : ''))
                query += ')'

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" No potemplate ref data info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned tower inspections Reference field values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        let towerInspectionsRefList = [];
                        for (let i = 0; i < result.length; i++) {
                            towerInspectionsRefList.push(result[i]);
                        }
                        output['towerinspectionsRefData'] = towerInspectionsRefList;
                        logger.debug("Getting all PM Template Reference Values:" + towerInspectionsRefList.length + 'items');
                        callback();
                    }
                });
            },
            function (callback) {
                logger.info("Getting pole info Data");
                query = queryFactory.fetchQuery('getSyncedPoleInfo');
                params = {};
                let eqInfo = "'towertype','tower_managed_by','tower_struct_next_inspection','tower_struct_last_inspection','tower_struct_inspect_by'"
                query = query.replace(`b.EQUIPMENT_TYPE='POLE'`, `b.EQUIPMENT_TYPE='${pmTypeName}'`);
                if (pmTypeName == 'TOWER') {
                    query += ` and c.EQUIPMENT_ATTRIBUTE_NAME in (${eqInfo})`;
                }
                query += ' and upper(b.EQUIPMENT_UNID)=:unid'
                params = { submarket: submarket.toUpperCase(), unid: unid.toUpperCase() }

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" No potemplate ref data info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned tower inspections Reference field values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        let sitesData = result;
                        let siteinfo = {}
                        sitesData.forEach(i => {
                            if (!siteinfo[i.SITE_UNID]) {
                                siteinfo[i.SITE_UNID] = { ...i, 'EQUIPMENT_INFO': {} };
                            }
                            if (i.EQUIPMENT_UUID) {
                                if (siteinfo[i.SITE_UNID] && siteinfo[i.SITE_UNID]['EQUIPMENT_INFO'] && siteinfo[i.SITE_UNID]['EQUIPMENT_INFO'][i.EQUIPMENT_UUID]) {
                                    let x = {};
                                    x[i.EQUIPMENT_ATTRIBUTE_NAME] = i.EQUIPMENT_ATTRIBUTE_VALUE
                                    siteinfo[i.SITE_UNID]['EQUIPMENT_INFO'][i.EQUIPMENT_UUID] = { ...siteinfo[i.SITE_UNID]['EQUIPMENT_INFO'][i.EQUIPMENT_UUID], ...x }
                                } else {
                                    if (!siteinfo[i.SITE_UNID]['EQUIPMENT_INFO']) {
                                        siteinfo[i.SITE_UNID]['EQUIPMENT_INFO'] = {};
                                    }

                                    let x = {};
                                    x[i.EQUIPMENT_ATTRIBUTE_NAME] = i.EQUIPMENT_ATTRIBUTE_VALUE;

                                    siteinfo[i.SITE_UNID]['EQUIPMENT_INFO'][i.EQUIPMENT_UUID] = x
                                }
                            } else {
                                siteinfo[i.SITE_UNID]['EQUIPMENT_INFO'] = [];
                            }
                            delete siteinfo[i.SITE_UNID]["EQIP_UNQ_ID"]
                            delete siteinfo[i.SITE_UNID]["EQUIPMENT_UUID"]
                            delete siteinfo[i.SITE_UNID]["EQUIPMENT_UNID"]
                            delete siteinfo[i.SITE_UNID]["EQUIPMENT_ATTRIBUTE_NAME"]
                            delete siteinfo[i.SITE_UNID]["EQUIPMENT_ATTRIBUTE_VALUE"]
                            delete siteinfo[i.SITE_UNID]["SITE_UNQ_ID"]
                            delete siteinfo[i.SITE_UNID]["SITE_UUID"]
                        })
                        output['towerData'] = Object.values(siteinfo).map(i => Object.keys(i.EQUIPMENT_INFO).length > 0 ? { ...i, 'EQUIPMENT_INFO': Object.values(i.EQUIPMENT_INFO) } : i)
                        logger.debug("Getting all tower Pole info Values:" + output['towerData'].length + 'items');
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
                return res.status(200).json({ output });
            }
        });
    },

    insertorUpdateTowerAttributesValues: function (req, res, next) {
        logger.info("##Tower inspection## - Insert/Update Attribute values");
        let query = queryFactory.fetchQuery('insertInspectionAttributesValues');
        let responseArr = new Array();
        let output = {};
        let params = {};
        let resArray = new Array();

        if (_.isEmpty(req.body) || req.body == 'undefined' || !(req.body.updatedData && req.body.updatedData.inspectionDetails && req.body.updatedData.inspectionSummary)) {
            var err = new error("400", "Bad Request", "req body data cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        let insertedData = req.body.updatedData;
        let opsTrackerCreateReqBody = req.body.opsTrackerCreateReqBody || null;
        let opsTrackerUpdateReqBody = req.body.opsTrackerUpdateReqBody || null;

        let opstrackerResponse = null;
        logger.info(JSON.stringify(req.body));

        async.series([
            (callback) => {
                if (opsTrackerCreateReqBody) {
                    let url = config.opsTrackerService.recordurl;
                    let args = {
                        data: opsTrackerCreateReqBody,
                        parameters: {},
                        headers: {
                            "Accept": "application/json",
                            "Authorization": config.app.authHeader,
                            "Content-Type": "application/json"
                        }
                    };

                    restClient.post(url, args, function (data, response) {
                        logger.info("##TowerInspection/Opstracker ## => Inserting tower data in opstracker")
                        if (data && data.fields && data.fields.meta_universalid) {
                            opstrackerResponse = JSON.parse(JSON.stringify(data.fields));
                            output['opstrackerResponse'] = opstrackerResponse
                            callback();
                        } else {
                            logger.info("## Tower/Opstracker ## => Error inserting tower data to opstracker");
                            let err = new error('500', 'Internal Server Error', "Please check the request data.Server has not returned any valid response for the create request");
                            resArray.push({ ...err, data });
                            output.errors = resArray;
                            callback(err);
                        }
                    }, function (err) {
                        logger.info("## Tower/Opstracker ## => Internal server error occured while inserting the data ");
                        let err1 = new error("500", "Internal server error", "Internal server error occured while inserting the data");
                        resArray.push(err1);
                        output.errors = resArray;
                        callback(err1);
                    });
                } else {
                    callback();
                }
            },
            (callback) => {
                if (opsTrackerUpdateReqBody) {
                    let url = config.opsTrackerService.recordurl;
                    let args = {
                        data: opsTrackerUpdateReqBody,
                        parameters: {
                        },
                        headers: {
                            "Accept": "application/json",
                            "Authorization": config.app.authHeader,
                            "Content-Type": "application/json"
                        }
                    };
                    logger.info(url, args)

                    restClient.put(url, args, function (data, response) {
                        logger.info("## Tower/Opstracker ## => Updating tower data to opstracker")
                        let isValidResponse = false;
                        isValidResponse = (data && data.fields && data.fields.meta_universalid && data.resultmessage == 'Record saved successfully')
                        if (isValidResponse) {
                            opstrackerResponse = JSON.parse(JSON.stringify(data.fields));
                            output['opstrackerResponse'] = opstrackerResponse
                            callback();
                        } else {
                            logger.debug("##Tower/Opstracker ## => Error updating tower data to opstracker");
                            let err = new error('500', 'Internal Server Error', "Server has not returned any valid response for the create request");
                            resArray.push({ ...err, data });
                            output.errors = resArray;
                            callback(err);
                        }
                    }, function (err) {
                        logger.info("##Tower/Opstracker ## => Internal server error occured while updating the data ");
                        let err1 = new error("500", "Internal server error", "Internal server error occured while updating the data");
                        resArray.push(err1);
                        output.errors = resArray;
                        callback(err1);
                    });
                } else {
                    callback();
                }
            },
            (callback) => {
                let keys = {
                    'STRUCTURE_TYPE': "structure_type",
                    'STRUCTURE_MATERIAL': "pole_type",
                    'STRUCTURE_OWNER': "structure_owner",
                    'POLE_CREATED_DATE': "structure_built_date",
                    'POLE_HEIGHT': "structure_height",
                    'ROW': "pole_row_private"
                };
                let unid_val = insertedData.inspectionSummary.map(i => i.EQUIPMENT_UNID || null);
                let eqType = insertedData.inspectionSummary.map(i => i.EQUIPMENT_TYPE || null);
                let status = insertedData.inspectionSummary.map(i => i.INSP_STATUS || null);
                eqType = eqType[0] == 'POLE';

                let opstrackerBody = {
                    "recordtype": "C2Pole",
                    "retrieve": "*",
                    "retrieveformat": "simple",
                    "meta_universalid": unid_val[0],
                    "data": {}
                }
                insertedData.inspectionDetails.forEach(item => {
                    if (Object.keys(keys).includes(item.ATTRIBUTE_NAME) && item.ATTRIBUTE_VALUE) {
                        opstrackerBody['data'][keys[item.ATTRIBUTE_NAME]] = item.ATTRIBUTE_VALUE;
                    }
                })
                if (Object.keys(opstrackerBody.data).length > 0 && eqType && status[0] != "PENDING_DRAFT" && insertedData.inspectionSummary.length == 1) {
                    let url = config.opsTrackerService.recordurl;
                    let args = {
                        data: opstrackerBody,
                        parameters: {},
                        headers: {
                            "Accept": "application/json",
                            "Authorization": config.app.authHeader,
                            "Content-Type": "application/json"
                        }
                    };
                    logger.info(url, args)

                    restClient.put(url, args, function (pole_data, pole_response) {
                        logger.info("## Tower/Opstracker ## => Updating go95 pole data to opstracker");
                        logger.info("Update response : ");
                        logger.info(JSON.stringify(pole_data));
                        let isValidResponse = false;
                        //output['g'] = {pole_data, url, args};
                        isValidResponse = (pole_data && pole_data.fields && pole_data.fields.meta_universalid && pole_data.resultmessage == 'Record saved successfully')
                        if (isValidResponse) {
                            output['opstrackerPoleUpdateResponse'] = pole_data.fields
                            callback();
                        } else {
                            logger.debug("##Tower/Opstracker ## => Error updating pole data to opstracker");
                            let err = new error('500', 'Internal Server Error', "Server has not returned any valid response for the create request");
                            resArray.push({ ...err, pole_data });
                            output.errors = resArray;
                            callback(err);
                        }
                    }, function (err) {
                        logger.info("##Tower/Opstracker ## => Internal server error occured while updating the pole data ");
                        let err1 = new error("500", "Internal server error", "Internal server error occured while updating the pole data");
                        resArray.push(err1);
                        output.errors = resArray;
                        callback(err1);
                    });
                } else {
                    callback();
                }
            },
            (callback) => {
                params = {
                    PM_LIST_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.PM_LIST_ID || null) },
                    PM_LIST_ITEM_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.PM_LIST_ITEM_ID || null) },
                    SITE_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.SITE_UNID || null) },
                    EQUIPMENT_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.EQUIPMENT_UNID || null) },
                    EQUIPMENT_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.EQUIPMENT_TYPE || null) },
                    INSPECTION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.INSPECTION_UNID || null) },
                    OPSTRACKER_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.OPSTRACKER_UNID || (opstrackerResponse ? opstrackerResponse.meta_universalid : null)) },
                    INSP_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.INSP_STATUS || null) },
                    INSP_COMPLETED_BY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.INSP_COMPLETED_BY || null) },
                    INSP_COMPLETED_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.INSP_COMPLETED_DATE || null) },
                    INSP_COMMENTS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.INSP_COMMENTS || null) },
                    LAST_UPDATED_BY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionSummary.map(i => i.LAST_UPDATED_BY || null) },

                    INSPECTION_DTL_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.INSPECTION_UNID || null) },
                    EQUIPMENT_DTL_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(i => i.EQUIPMENT_UNID || null) },
                    ATTRIBUTE_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.ATTRIBUTE_ID || null) },
                    ATTRIBUTE_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.ATTRIBUTE_NAME || null) },
                    ATTRIBUTE_VALUE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.ATTRIBUTE_VALUE || null) },
                    ATTRIBUTE_CATEGORY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.ATTRIBUTE_CATEGORY || null) },
                    ATTRIBUTE_SUBCATEGORY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.ATTRIBUTE_SUBCATEGORY || null) },
                    ATTRIBUTE_FIELDS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.ATTRIBUTE_FIELDS || null) },
                    ATTRIBUTE_COMMENTS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.ATTRIBUTE_COMMENTS || null) },
                    LAST_UPDATED_BY_DTL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetails.map(item => item.LAST_UPDATED_BY || null) },

                    "INSP_DETAIL_DEL_STR": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionDetailsDel || null },
                    "INSP_SMRY_ITEMCOUNT": insertedData.inspectionSummary.length,
                    "INSP_DETAILS_ITEMCOUNT": insertedData.inspectionDetails.length,
                    "RESULT_MSG": { dir: oracledb.BIND_OUT, type: oracledb.STRING }
                }

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        let errorList = (err + '').split('\n');
                        let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20002') || errorDetails.includes('ORA-20003')));
                        err = errorData ? errorData.split(':')[2] : err + '';
                        err = new error("400", "Something went wrong while inserting tower Attributes values.Please check the data.", { errorList, errorData });
                        logger.debug("Error in inserting tower Attribute data: " + err);
                        resArray.push(err);
                        output.Error = resArray;
                        callback(err)
                    }
                    else {
                        output['vpInsertResponse'] = outbinds
                        callback();
                    }
                }, {  autoCommit: true, rollbackNeeded: true });
            },
        ], (err, result) => {
            if (err) {
                return res.status(500).json(output);
            } else {
                res.status(200).send({ opstrackerResponse, ...output })
            }
        })
    },
    getTowerPlannerData: function (req, res, next) {
        logger.info("## Tower Inspection ## - get Tower Inspection planner values");
        let query = queryFactory.fetchQuery('getTowerPlannerData');
        let count_query = 'select count(*) as COUNT from ' + query.split('from')[1];
        let responseArr = new Array();
        let output = {};
        let params = {};
        let resArray = new Array();
        let sub_market = req.query.sub_market || null;
        let mgr_id = req.query.mgrId || null;

        if (_.isEmpty(sub_market) || sub_market == 'undefined' || sub_market == null) {
            var err = new error("400", "Bad Request", "sub_market cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            sub_market = sub_market.toUpperCase();
        }

        params = { sub_market }

        if (mgr_id) {
            mgr_id = mgr_id.toLowerCase();
            params = { sub_market, mgr_id }
            query = query.replace(':sub_market', ':sub_market and lower(viop.LOCATION_MANAGER_ID)=:mgr_id ');
            count_query = count_query.replace(':sub_market', ':sub_market and lower(viop.LOCATION_MANAGER_ID)=:mgr_id');
        }

        oraUtil.execute(count_query, params, function (err, countResult, outbinds, rowsAffected) {
            if (err) {
                err = new error("400", "Something went wrong while getting Tower inspection planner data count.", err + '');
                logger.debug("Error in getting Tower inspection planner data count: " + err);
                resArray.push(err);
                output.Error = resArray;
                res.status(400).json(output);
            } else {
                countResult = countResult[0]['COUNT'];
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("400", "Something went wrong while getting Tower inspection planner data.", err + '');
                        logger.debug("Error in getting Tower inspection planner data: " + err);
                        resArray.push(err);
                        output.Error = resArray;
                        res.status(400).json(output);
                    }
                    else {
                        result = result.map(i => {
                            let completedDate = moment(i.PM_ITEM_COMPLETED_DATE);
                            let today = moment();
                            const diff = today.diff(completedDate, 'days');
                            diff >= 7 ? i = { ...i, PRIORITY: 'P2', diff } : i = { ...i, PRIORITY: 'P3', diff }
                            return i;
                        })
                        res.status(200).json({ towerPlannerData: result });
                    }
                }, { maxRows: countResult + 100 });
            }
        });
    },

    generateInspectionPDF: function (req, res, next) {
        logger.info("## Tower Inspection ## - Generating Inspection PDF file");
        let output = {};
        let params = {};
        let resArray = new Array();
        let inspectionData = req.body || null;
        let requestType = req.query.type || null;

        if (_.isEmpty(requestType) || requestType == 'undefined' || requestType == null) {
            var err = new error("400", "Bad Request", "requestType cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            requestType = requestType.toUpperCase();
        }

        if (_.isEmpty(inspectionData) || inspectionData == 'undefined' || inspectionData == null) {
            var err = new error("400", "Bad Request", "inspectionData cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        if (inspectionData && ['TOWER', 'POLE'].includes(requestType)) {

            this.uploadInspectionPDFToOpstracker(inspectionData, requestType, output, function (data, err) {
                (err) ? res.status(500).json(data) : res.status(200).json({ output: data })
            })
        } else {
            let query = `select PM_LIST_ID, PM_LIST_ITEM_ID,PM_ATTACHMENTS_ID, PM_FILE_CATEGORY, PM_FILE_NAME, PM_FILE_TYPE from VENDORPM_ATTACHMENTS 
            where PM_FILE_NAME like '%pm_compressed%' and pm_list_item_id = :pmListItemId`;
            params = { pmListItemId: inspectionData.pmItemInfo.PM_LIST_ITEM_ID_PS || inspectionData.pmItemInfo.PM_LIST_ITEM_ID };
            let self = this;
            oraUtil.execute(query, params, function (err, result1) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error retriving PMListItem attachments data");
                    logger.debug("Error in retriving PMListItem attachments data: " + err);
                    resArray.push(err);
                    output.Error = resArray;
                    res.status(500).json(output);
                }
                else {
                    let attachmentsData = result1.map((item, index) => {
                        let type = item.PM_FILE_TYPE.split(';base64,_');
                        type[0] += ';base64,'
                        return {
                            PM_LIST_ID: item.PM_LIST_ID, PM_LIST_ITEM_ID: item.PM_LIST_ITEM_ID, PM_ATTACHMENTS_ID: item.PM_ATTACHMENTS_ID,
                            PM_FILE_CATEGORY: item.PM_FILE_CATEGORY, PM_FILE_NAME: item.PM_FILE_NAME, PM_FILE_TYPE: type[1]
                        }
                    })
                    logger.info("Getting all PM List Item Attachments Data:" + attachmentsData.length);

                    inspectionData.attachmentList = attachmentsData;

                    self.uploadInspectionPDFToVP(inspectionData, requestType, output, function (data, err) {
                        (err) ? res.status(500).json(data) : res.status(200).json({ output: data })
                    })
                }
            });
        }
    },

    uploadInspectionPDFToVP: function (inspectionData, requestType, output, cb) {
        let { attachmentList } = inspectionData;
        attachmentList = attachmentList.filter(i => ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(i.PM_FILE_TYPE.toLowerCase()))

        output['base64DefData'] = {
            allFilesData: [],
            newFileData: {
                columns: []
            },
            newFileNameData: {
                columns: []
            },
            iterationCount: 0
        }
        var self = this;

        async.each(attachmentList, function (file, callback) {
            let query = queryFactory.fetchQuery('getAttachments');
            query += ' and PM_LIST_ITEM_ID=:pmListItemId and PM_ATTACHMENTS_ID = :attachmentId';
            let params = {
                pmListId: '%|^' + file.PM_LIST_ID + '|^%', category: 'VP',
                pmListItemId: file.PM_LIST_ITEM_ID, attachmentId: file.PM_ATTACHMENTS_ID
            }

            oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                if (err) {
                    err = new error("400", "Not Found", "PMType attributes are not found");
                    logger.debug("Error in getting all PMType attributes: " + err);
                    output['errors'] = err
                    callback(output, err);
                } else {
                    if (result.length > 0) {

                        output['base64DefData']['iterationCount'] += 1;
                        let type = result[0].PM_FILE_TYPE.split(';base64,_');
                        type[0] += ';base64,'
                        let base64data = type[0] + ((result[0].PM_FILE_DATA).toString('base64'));

                        output['base64DefData']['newFileNameData']['columns'].push({
                            text: file.PM_FILE_NAME,
                            alignment: 'center',
                            fontSize: 10
                        })
                        output['base64DefData']['newFileData']['columns'].push({
                            image: base64data,
                            fit: [230, 300],
                            alignment: 'center'
                        })
                        if (output['base64DefData']['newFileData']['columns'].length == 2) {
                            output['base64DefData']['allFilesData'].push({ ...output['base64DefData']['newFileData'] });
                            output['base64DefData']['allFilesData'].push({ ...output['base64DefData']['newFileNameData'] });
                            output['base64DefData']['allFilesData'].push(" ")
                            output['base64DefData']['newFileData']['columns'] = [];
                            output['base64DefData']['newFileNameData']['columns'] = [];
                        }
                        if (output['base64DefData']['iterationCount'] == attachmentList.length) {
                            if (output['base64DefData']['newFileData']['columns'].length) {
                                output['base64DefData']['allFilesData'].push({ ...output['base64DefData']['newFileData'] });
                                output['base64DefData']['allFilesData'].push({ ...output['base64DefData']['newFileNameData'] });
                                output['base64DefData']['allFilesData'].push(" ")
                                output['base64DefData']['newFileData']['columns'] = [];
                                output['base64DefData']['newFileNameData']['columns'] = [];
                            }
                            createInspectionPDF(inspectionData, output['base64DefData']['allFilesData'], requestType, async function (data, err) {
                                if (data) {
                                    let request = {
                                        "query": {
                                        },
                                        "body": {
                                            "fileList": [
                                                {
                                                    "PM_LIST_ITEM_ID": inspectionData.pmItemInfo.PM_LIST_ITEM_ID_PS || inspectionData.pmItemInfo.PM_LIST_ITEM_ID,
                                                    "PM_LOCATION_UNID": inspectionData.pmItemInfo.PM_LOCATION_UNID || inspectionData.pmItemInfo.PM_ITEM_UNID,
                                                    "PM_FILE_CATEGORY": "VP",
                                                    "PM_FILE_NAME": data[0].name,
                                                    "PM_FILE_TYPE": "pdf",
                                                    "PM_FILE_SIZE": data[0].size + '',
                                                    "PM_FILE_DATA": data[0].data,
                                                    "LAST_UPDATED_BY": "SYSTEM",
                                                    "PM_LIST_ID": inspectionData.pmItemInfo.PM_LIST_ID,
                                                    "ASSOCIATED_PM_LISTS": inspectionData.pmItemInfo.PM_LIST_ID + ''
                                                }
                                            ]
                                        }
                                    }

                                    CommonController.uploadAttachment(request, null, function (pdfData, err,) {
                                        if (err) {
                                            output['base64DefData'] = []
                                            cb(output, 'err')
                                        } else {
                                            output = {};
                                            logger.info('back to controller')
                                            output['pdfFiles'] = pdfData;
                                            cb(output, null)
                                        }
                                    })
                                } else {
                                    callback(err)
                                }
                            })
                        } else {
                            callback()
                        }
                    }
                }
            });

        }, function (err) {
            // if any of the file processing produced an error, err would equal that error
            if (err) {
                output['base64DefData'] = []
                cb(output, err)
            } else {
                if (attachmentList.length == 0) {
                    createInspectionPDF(inspectionData, [], requestType, async function (data, err) {
                        if (data) {
                            let request = {
                                "query": {},
                                "body": {
                                    "fileList": [
                                        {
                                            "PM_LIST_ITEM_ID": inspectionData.pmItemInfo.PM_LIST_ITEM_ID_PS || inspectionData.pmItemInfo.PM_LIST_ITEM_ID,
                                            "PM_LOCATION_UNID": inspectionData.pmItemInfo.PM_LOCATION_UNID || inspectionData.pmItemInfo.PM_ITEM_UNID,
                                            "PM_FILE_CATEGORY": "VP",
                                            "PM_FILE_NAME": data[0].name,
                                            "PM_FILE_TYPE": "pdf",
                                            "PM_FILE_SIZE": data[0].size + '',
                                            "PM_FILE_DATA": data[0].data,
                                            "LAST_UPDATED_BY": "SYSTEM INSERT",
                                            "PM_LIST_ID": inspectionData.pmItemInfo.PM_LIST_ID,
                                            "ASSOCIATED_PM_LISTS": inspectionData.pmItemInfo.PM_LIST_ID + ''
                                        }
                                    ]
                                }
                            }
                            CommonController.uploadAttachment(request, null, function (pdfData, err,) {
                                if (err) {
                                    output['base64DefData'] = []
                                    cb(output, 'err')
                                } else {
                                    output = {};
                                    logger.info('back to controller')
                                    output['pdfFiles'] = pdfData;
                                    cb(output, null)
                                }
                            })
                        }
                        else {
                            output['base64DefData'] = []
                            cb(output, 'err')
                        }
                    })
                } else {
                    cb(output, null)
                }
            }
        });
    },

    uploadInspectionPDFToOpstracker: function (inspectionData, requestType, output, cb) {

        let attachmentList = inspectionData && inspectionData.output ? inspectionData.output.attachmentList : [];
        attachmentList = attachmentList.filter(i => i.file_name.includes('_compressed') && ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(i.file_name.split('.')[i.file_name.split('.').length - 1].toLowerCase()))
        attachmentList = attachmentList.sort((a, b) => (b.category.toUpperCase() > a.category.toUpperCase()) ? -1 : ((b.category.toUpperCase() < a.category.toUpperCase()) ? 1 : 0))
        let genResultData = inspectionData.getGO95PoleInfo
        if (requestType == 'POLE') {

            createInspectionPDF(inspectionData, [], requestType, async function (data, err) {
                if (data) {

                    let request = {
                        "query": {},
                        "body": {
                            "fileList": [
                                {
                                    "PM_LIST_ITEM_ID": inspectionData && inspectionData.data && inspectionData.data.getGO95PoleInfo && inspectionData.data.getGO95PoleInfo.poleAttributeData.length > 0 ? Number(inspectionData.data.getGO95PoleInfo.poleAttributeData[0].PM_LIST_ITEM_ID) : '',
                                    "PM_LOCATION_UNID": inspectionData && inspectionData.data && inspectionData.data.getGO95PoleInfo && inspectionData.data.getGO95PoleInfo.poleData.length > 0 ? inspectionData.data.getGO95PoleInfo.poleData[0].SITE_UNID : '',
                                    "PM_FILE_CATEGORY": "VP",
                                    "PM_FILE_NAME": data[0].name,
                                    "PM_FILE_TYPE": "pdf",
                                    "PM_FILE_SIZE": data[0].size + '',
                                    "PM_FILE_DATA": data[0].data,
                                    "LAST_UPDATED_BY": "SYSTEM INSERT",
                                    "PM_LIST_ID": inspectionData && inspectionData.data && inspectionData.data.getGO95PoleInfo && inspectionData.data.getGO95PoleInfo.poleAttributeData.length > 0 ? Number(inspectionData.data.getGO95PoleInfo.poleAttributeData[0].PM_LIST_ID) : '',
                                    "ASSOCIATED_PM_LISTS": inspectionData && inspectionData.data && inspectionData.data.getGO95PoleInfo && inspectionData.data.getGO95PoleInfo.poleAttributeData.length > 0 ? inspectionData.data.getGO95PoleInfo.poleAttributeData[0].PM_LIST_ID : '',
                                }
                            ]
                        }
                    }
                    console.log('query request', JSON.stringify(request))
                    CommonController.uploadAttachment(request, null, async function (pdfData, err,) {
                        if (err) {
                            output['base64DefData'] = []
                            cb(output, 'err')
                        } else {
                            output = {};
                            logger.info('back to controller')
                            output['pdfFiles'] = pdfData;
                            try {
                                logger.info("opstracker inspection pdf data");
                                data[0].data = 'base64,' + data[0].data;
                                data[0].name = data[0].name + '.pdf';
                                let pdfData = await formFileUploadUtil.attachFiles(inspectionData.data.getGO95PoleInfo.poleAttributeData[0]['OPSTRCK_INSP_UNID'], data, config.fileUpload.path + '/', 'GO 95');
                                logger.info(pdfData);
                            } catch (err) {
                                logger.info(JSON.stringify(err));
                            }
                            cb(output, null)
                        }
                    })
                }
                else {
                    output['base64DefData'] = []
                    cb(output, 'err')
                }
            })

        }
        else {
            output['base64DefData'] = {
                allFilesData: [],
                newFileData: {
                    columns: []
                },
                newFileNameData: {
                    columns: []
                },
                iterationCount: 0
            }
            async.each(attachmentList, function (file, callback) {
                let { source_universalid: unid, file_name: name } = file;
                var url = config.opsTrackerService.downloadAttachment + unid + '/' + name;
                var args = {
                    parameters: {},
                    headers: {
                        "Authorization": config.app.authHeader
                    }
                };

                restClient.get(url, args, function (data, response) {
                    output['base64DefData']['iterationCount'] += 1;
                    logger.info("## Opstracker ## => Attachment buffer Retrived :");
                    if (data) {
                        let buff = new Buffer(data);
                        let base64data = `data:${response.headers['content-type']};base64,` + buff.toString('base64');
                        output['base64DefData']['newFileNameData']['columns'].push({
                            text: file.file_name + '(' + file.category + ')',
                            alignment: 'center',
                            fontSize: 10
                        })
                        output['base64DefData']['newFileData']['columns'].push({
                            image: base64data,
                            fit: [230, 300],
                            alignment: 'center'
                        })
                        if (output['base64DefData']['newFileData']['columns'].length == 2) {
                            output['base64DefData']['allFilesData'].push({ ...output['base64DefData']['newFileData'] });
                            output['base64DefData']['allFilesData'].push({ ...output['base64DefData']['newFileNameData'] });
                            output['base64DefData']['allFilesData'].push(" ")
                            output['base64DefData']['newFileData']['columns'] = [];
                            output['base64DefData']['newFileNameData']['columns'] = [];
                        }
                        if (output['base64DefData']['iterationCount'] == attachmentList.length) {
                            if (output['base64DefData']['newFileData']['columns'].length) {
                                output['base64DefData']['allFilesData'].push({ ...output['base64DefData']['newFileData'] });
                                output['base64DefData']['allFilesData'].push({ ...output['base64DefData']['newFileNameData'] });
                                output['base64DefData']['allFilesData'].push(" ")
                                output['base64DefData']['newFileData']['columns'] = [];
                                output['base64DefData']['newFileNameData']['columns'] = [];
                            }
                            let opstrackerUnid = requestType == 'TOWER' ? inspectionData.output.towerAttributeData[0]['OPSTRACKER_UNID'] : inspectionData.output.poleAttributeData[0]['OPSTRCK_INSP_UNID']
                            createInspectionPDF(inspectionData, output['base64DefData']['allFilesData'], requestType, async function (data, err) {
                                if (data) {
                                    let pdfData = await formFileUploadUtil.attachFiles(opstrackerUnid, data, config.fileUpload.path + '/', 'INSPECTION');
                                    output = {};
                                    logger.info('back to controller')
                                    output['pdfFiles'] = pdfData;
                                    output['base64Data'] = '';//data
                                    callback();
                                } else {
                                    callback(err)
                                }
                            })
                        } else {
                            callback()
                        }
                    } else {
                        let err = new error("500", "Internal server error", "Internal server Error while getting attachemnt buffer data");
                        callback(err);
                    }
                });
            }, function (err) {
                // if any of the file processing produced an error, err would equal that error
                if (err) {
                    output['base64DefData'] = []
                    cb(output, err)
                } else {
                    if (attachmentList.length == 0) {
                        createInspectionPDF(inspectionData, [], requestType, async function (data, err) {
                            if (data) {
                                let pdfData = await formFileUploadUtil.attachFiles(inspectionData.output.towerAttributeData[0]['OPSTRACKER_UNID'], data, config.fileUpload.path + '/', 'INSPECTION');
                                output = {};
                                logger.info('back to controller')
                                output['pdfFiles'] = pdfData;
                                cb(output, null)
                            }
                            else {
                                output['base64DefData'] = []
                                res.status(500).json(output)
                            }
                        })
                    }
                    else {
                        cb(output, null)
                    }

                }
            });
        }

    }

};