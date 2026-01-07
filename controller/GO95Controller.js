var queryFactory = require( '../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb = require('oracledb');
var formFileUploadUtil = require( '../util/formFileUploadUtil');

module.exports = {

    getAttributesDataForGO95Pole: function (req, res, next) {
        logger.info("##GO95## - Getting Pole attribute info with ref data");
        let query = queryFactory.fetchQuery('getPMListsForVP');
        let responseArr = new Array();
        let pmListItemId = req.query.pmListItemId || null;
        let pmListId = req.query.pmListId || null;
        let submarket = req.query.submarket || null;
        let unid = req.query.unid || null;
        let output = {};
        output['go95DeviationsRefData'] =[];
        let params = [];

        if (_.isEmpty(pmListItemId) || pmListItemId == 'undefined' || pmListItemId == 'null') {
            let err = new error("400", "Bad Request", "Required param pmListItemId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(pmListId) || pmListId == 'undefined' || pmListId == 'null') {
            let err = new error("400", "Bad Request", "Required param pmListId cannot be null/undefined");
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

        async.series([
            function (callback) {
                query = queryFactory.fetchQuery('getGO95CompletedInspectionData')
                params = {pmListItemId}

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving completed deviation data");
                        logger.debug("Error in retriving completed deviation data: " + err);
                        callback(err);
                    }
                    else {
                        let attributeData = [];
                        for (let i = 0; i < result.length; i++) {
                            attributeData.push(result[i]);
                        }
                        logger.debug("Getting all completed deviation data:" + attributeData);
                        output['poleAttributeData'] = attributeData;
                        if(attributeData.length > 0 && attributeData[0].OPSTRACKER_UNID) {
                            let url = config.opsTrackerService.recordurl;
                            let args = {
                                parameters: {
                                    recordtype: "c2poleinspection",
                                    meta_universalid: attributeData[0].OPSTRACKER_UNID,
                                    api_fields: 'vendor_id,service_email,vendor_sponsor_id,vendor_name,vendor_category,peoplesoft_id,vendor_portal,phone',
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
                                logger.info("## GO95/Opstracker ## => Getting opstracker pole data "+attributeData[0].OPSTRCK_INSP_UNID)
                                if (data && data.fields) {
                                    output['poleAttributeDataFromOpstracker'] = JSON.parse(JSON.stringify(data.fields));
                                    callback();
                                } else {
                                    logger.debug("## IOP ## => No data found for pole unid ");
                                    let err = new error('500', 'Internal Server Error', "Server has not returned pole unid data");
                                    responseArr.push(err);
                                    output.errors = responseArr;
                                    callback(err);
                                }
                            })
                        } else {
                             output['poleAttributeDataFromOpstracker'] = null;
                             callback();
                        }
                    }
                });
            },
            function (callback) {
                if (output['poleAttributeDataFromOpstracker'] && output['poleAttributeDataFromOpstracker']['meta_universalid']) {
                    var url = config.opsTrackerService.getAttachmentsInfo;
                    var args = {
                        parameters: {
                            unid: output['poleAttributeDataFromOpstracker']['meta_universalid']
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
            /*function (callback) {
                logger.info("Getting all GO95 Deviation Ref Data");
                query = queryFactory.fetchQuery('getGO95DeviationsRefData');
                params = {};

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" No potemplate ref data info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned GO95Deviations Reference field values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        let go95DeviationsRefList = [];
                        for (let i = 0; i < result.length; i++) {
                            go95DeviationsRefList.push(result[i]);
                        }
                        output['go95DeviationsRefData'] = go95DeviationsRefList
                        logger.debug("Getting all PM Template Reference Values:" + go95DeviationsRefList.length + 'items');
                        callback();
                    }
                });
            },*/
            function (callback) {
                logger.info("Getting pole info Data");
                query = queryFactory.fetchQuery('getSyncedPoleInfo');
                params = {};
                let eqInfo = "'structure_type','pole_type','structure_built_date', 'structure_height','ps_loc','structure_owner','row_type','pole_row_private','derived_last_inspection_type','last_pole_patrol_insp','last_pole_detailed_insp','inspection_type','next_pole_patrol_insp','next_pole_detailed_insp','pole_unid'"
                query+=` and c.EQUIPMENT_ATTRIBUTE_NAME in (${eqInfo})`
                query+=' and upper(b.EQUIPMENT_UNID)=:unid'
                params = {submarket:submarket.toUpperCase(), unid: unid.toUpperCase()}

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" No potemplate ref data info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned GO95Deviations Reference field values");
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
                        output['poleData'] = Object.values(siteinfo).map(i => Object.keys(i.EQUIPMENT_INFO).length >0 ? {...i, POLE_NUMBER:i.PS_LOCATION_ID, 'EQUIPMENT_INFO': Object.values(i.EQUIPMENT_INFO)} : i)
                        logger.debug("Getting all GO95 Pole info Values:" + output['poleData'].length + 'items');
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
                return res.status(200).json({output});
            }
        });
    },

    insertGO95AttributesValues: function (req, res, next) {
        logger.info("##GO95## - Insert GO95 Attribute values");
        let query = queryFactory.fetchQuery('insertGO95AttributesValues');
        let responseArr = new Array();
        let output = {};
        let params = {};
        let resArray = new Array();

        if (_.isEmpty(req.body) || req.body == 'undefined' || !(req.body.updatedData && req.body.updatedData.inspectionResult && req.body.updatedData.deviationResult)) {
            var err = new error("400", "Bad Request", "data cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        let insertedData = req.body.updatedData;
        let opsTrackerCreateReqBody = req.body.opsTrackerCreateReqBody || null;
        let opsTrackerUpdateReqBody = req.body.opsTrackerUpdateReqBody || null;
        let opsTrackerBulkUpdateReqBody = req.body.opsTrackerBulkUpdateReqBody || null;

        let opstrackerResponse = null;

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
                        logger.info("## GO95/Opstracker ## => Inserting pole data in opstracker")
                        if (data && data.fields && data.fields.cfd_deviations.length >= 0) {
                            opstrackerResponse = JSON.parse(JSON.stringify(data.fields));
                            output['opstrackerResponse'] = opstrackerResponse
                            callback();
                        } else {
                            logger.info("## GO95/Opstracker ## => Error inserting pole data to opstracker");
                            let err = new error('500', 'Internal Server Error', "Please check the request data.Server has not returned any valid response for the create request");
                            resArray.push({...err,data});
                            output.errors = resArray;
                            callback(err);
                        }
                    }, function (err) {
                        logger.info("## GO95/Opstracker ## => Internal server error occured while inserting the data ");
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
                if (opsTrackerUpdateReqBody || opsTrackerBulkUpdateReqBody) {
                    let updateType = opsTrackerUpdateReqBody ? 'UPDATE' : 'BULK_UPDATE';
                    let updateBody = updateType=='UPDATE' ? opsTrackerUpdateReqBody : opsTrackerBulkUpdateReqBody;
                    let url = updateType=='UPDATE' ? config.opsTrackerService.recordurl : config.opsTrackerService.recordurl.split('rest')[0]+'vzw/updatePoleDeviations.php';
                    let args = {
                        data: updateBody,
                        parameters: {
                        },
                        headers: {
                            "Accept": "application/json",
                            "Authorization": config.app.authHeader,
                            "Content-Type": "application/json"
                        }
                    };
                    logger.info(url, args, updateType)

                    restClient.put(url, args, function (data, response) {
                        logger.info("## GO95/Opstracker ## => Updating pole data to opstracker")
                        let isValidResponse = false;
                        updateType=='UPDATE' ? isValidResponse=(data && data.fields && data.fields.cfd_deviations.length >= 0) : isValidResponse=(data && data.resultmessage=='Success' && data.results.length >= 1)
                        if (isValidResponse) {
                            opstrackerResponse = updateType=='UPDATE' ? JSON.parse(JSON.stringify(data.fields)) : JSON.parse(JSON.stringify(data.results));;
                            output['opstrackerResponse'] = opstrackerResponse
                            if(updateType == 'BULK_UPDATE') {
                                output['opstrackerResponse'] = null;
                                output['opstrackerBulkUpdateResponse'] = [...opstrackerResponse];
                                opstrackerResponse = null;
                            }
                            callback();
                        } else {
                            logger.debug("## GO95/Opstracker ## => Error updating pole data to opstracker");
                            let err = new error('500', 'Internal Server Error', "Server has not returned any valid response for the create request");
                            resArray.push({...err,data});
                            output.errors = resArray;
                            callback(err);
                        }
                    }, function (err) {
                        logger.info("## GO95/Opstracker ## => Internal server error occured while updating the data ");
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
                params = {
                    PM_LIST_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.PM_LIST_ID || null) },
                    PM_LIST_ITEM_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.PM_LIST_ITEM_ID || null) },
                    // POLE_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.POLE_UNID || null) },
                    INSPECTION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.INSPECTION_UNID || null) },
                    INSP_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.INSP_TYP || null) },
                    INSP_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.INSP_STATUS || null) },
                    INSP_COMPLETION_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.INSP_COMPLETION_DATE || null) },
                    INSP_TECH: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.INSP_TECH || null) },
                    INSP_VENDOR_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.INSP_VENDOR_ID || null) },
                    INSP_COMMENTS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.INSP_COMMENTS || null) },
                    DEVIATION_FOUND: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.DEVIATION_FOUND || null) },
                    LAST_UPDATED_BY_INSP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.LAST_UPDATED_BY || null) },
                    OPSTRCK_INSP_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => opstrackerResponse ? opstrackerResponse.meta_universalid : item.OPSTRCK_INSP_UNID) },
                    RMV_DEVIATIONS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.inspectionResult.map(item => item.RMV_DEVIATIONS || null) },

                    INSPECTION_UNID_DEV: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.INSPECTION_UNID || null) },
                    POLE_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.POLE_UNID || null) },
                    DEVIATION_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.DEVIATION_ID || null) },
                    DEVIATION_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.DEVIATION_NAME || null) },
                    DEVIATION_OWNBYVZ: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.DEVIATION_OWNBYVZ || null) },
                    DEVIATION_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.DEVIATION_STATUS || null) },
                    OTHER_DEVIATION_OWNERS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.OTHER_DEVIATION_OWNERS || null) },
                    REMEDIATION_LEVEL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.REMEDIATION_LEVEL || null) },
                    DEVIATION_COMMENTS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.DEVIATION_COMMENTS || null) },
                    REMEDIATION: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.REMEDIATION || null) },
                    REMEDIATION_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.REMEDIATION_STATUS || null) },
                    REMEDIATION_COMMENTS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.REMEDIATION_COMMENTS || null) },
                    REMEDIATION_ACCPT: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.REMEDIATION_ACCPT || null) },
                    REMEDIATION_ACCPT_BY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.REMEDIATION_ACCPT_BY || null) },
                    REMEDIATION_ACCPT_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.REMEDIATION_ACCPT_DATE || null) },
                    LAST_UPDATED_BY_DEVI: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => item.LAST_UPDATED_BY || null) },
                    OPSTRCK_DEVIATION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => {
                        let deviationData = null;
                        deviationData = opstrackerResponse ? opstrackerResponse.cfd_deviations.find(i => i.deviation.toUpperCase() == item.DEVIATION_NAME.toUpperCase()) : null
                        return deviationData ? deviationData.meta_universalid : item.OPSTRCK_DEVIATION_UNID
                    }) },
                    OPSTRCK_REMEDIATION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.deviationResult.map(item => null) },

                    "INSP_ITEMCOUNT": insertedData.inspectionResult.length,
                    "DEV_ITEMCOUNT": insertedData.deviationResult.length,
                    "RESULT_MSG": { dir: oracledb.BIND_OUT, type: oracledb.STRING }
                }

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        let errorList = (err + '').split('\n');
                        let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20002') || errorDetails.includes('ORA-20003')));
                        if (errorData) {
                            err = errorData.split(':')[2];
                        }
                        err = new error("400", "Something went wrong while inserting GO95 Attributes values.Please check the data.", errorData);
                        logger.debug("Error in inserting GO95 Attribute data: " + err);
                        resArray.push(err);
                        output.Error = resArray;
                        callback(err)
                    }
                    else {
                        output['vpInsertResponse'] = outbinds
                        callback();
                    }
                }, { rollbackNeeded: true });
            },
        ], (err, result) => {
            if (err) {
                return res.status(500).json(output);
            } else {
                res.status(200).send({opstrackerResponse, ...output})
            }
        })
    },
    getGO95PoleInspectionData: function (req, res, next) {
        logger.info("##GO95## - get GO95 inspection values");
        let query = queryFactory.fetchQuery('getGO95PoleInspectionData');
        let responseArr = new Array();
        let output = {};
        let params = {};
        let resArray = new Array();
        let pmListId = req.query.pmListId || null;
        let pmListItemId = req.query.pmListItemId || null;

        if (_.isEmpty(pmListId) || pmListId == 'undefined' || pmListId == null) {
            var err = new error("400", "Bad Request", "pmListId cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        params = {pmListId}
        if (pmListId.split(',').length > 1) {
            params = {};
            query = query.replace(/:pmListId/gi, (matched) => pmListId)
        }

        if(pmListItemId) {
            query = query.replace(':pmListId) gs',':pmListId and gi.PM_LIST_ITEM_ID=:pmListItemId) gs')
            query += ' and vpi.PM_LIST_ITEM_ID=:pmListItemId'
            params = {...params, pmListItemId}
        }

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("400", "Something went wrong while getting GO95 pole data values.Please check the data.", err+'');
                logger.debug("Error in getting GO95 inspection data: " + err);
                resArray.push(err);
                output.Error = resArray;
                res.status(400).json(output);
            }
            else {
                let resultData = {};
                result.forEach(i => {

                    if(i.ROWNUMBER == 1 && resultData[i.PM_LIST_ITEM_ID_VPI]) {
                        resultData[i.PM_LIST_ITEM_ID_VPI] = {...i, REMEDIATION_LEVEL: '*'+i.REMEDIATION_LEVEL }
                    }

                    if(i.ROWNUMBER == 2 && resultData[i.PM_LIST_ITEM_ID_VPI]) {
                        resultData[i.PM_LIST_ITEM_ID_VPI]['REMEDIATION_LEVEL'] ='*'+resultData[i.PM_LIST_ITEM_ID_VPI]['REMEDIATION_LEVEL'] 
                    }

                    if(!resultData[i.PM_LIST_ITEM_ID_VPI]) {
                        resultData[i.PM_LIST_ITEM_ID_VPI] = i;
                    }
                })
                res.status(200).json({pmListItems: Object.values(resultData)});
            }
        }, { rollbackNeeded: false });
    },
    getGO95PlannerData: function (req, res, next) {
        logger.info("##GO95## - get GO95 planner values");
        let query = queryFactory.fetchQuery('getGO95PlannerList');
        let count_query = queryFactory.fetchQuery('getGo95PlannerItemsCount');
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

        params = {sub_market}

        if(mgr_id) {
            mgr_id = mgr_id.toUpperCase();
            params = {sub_market, mgr_id}
            query = query.replace(':sub_market', ':sub_market and upper(vpi.location_manager_id)=:mgr_id ');
            count_query = count_query.replace(':sub_market', ':sub_market and upper(vpi.location_manager_id)=:mgr_id ');
        }

        oraUtil.execute(count_query, params, function (err, countResult, outbinds, rowsAffected) {
            if (err) {
                err = new error("400", "Something went wrong while getting GO95 planner data count.", err + '');
                logger.debug("Error in getting GO95 planner data count: " + err);
                resArray.push(err);
                output.Error = resArray;
                res.status(400).json(output);
            } else {
                countResult = countResult[0]['COUNT'];
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("400", "Something went wrong while getting GO95 planner data.", err + '');
                        logger.debug("Error in getting GO95 planner data: " + err);
                        resArray.push(err);
                        output.Error = resArray;
                        res.status(400).json(output);
                    }
                    else {
                        result = result.map(i => {
                            let completedDate = moment(i.ACCEPTED_DATE);
                            let today = moment();
                            const diff = today.diff(completedDate, 'days');
                            diff >= 7 ? i={...i, PRIORITY:'P2', diff} : i={...i, PRIORITY:'P3', diff}
                            return i;
                        })
                        res.status(200).json({ go95PlannerData: result });
                    }
                }, { maxRows: countResult + 100, rollbackNeeded: false });
            }
        });
    },
    attachFilesForGO95Inspection: async function (req, res, next) {
        let unid = req.query.unid;
        let category = req.query.category || 'Inspection';
        let files = req.body.files;
        let uploadDir = config.fileUpload.path + '/';

        try {
            let data = await formFileUploadUtil.attachFiles(unid, files, uploadDir, category);
            return res.status(200).send(data);
        } catch (error) {
            logger.error(error);
            return res.status(500).send({ status: 500, title: "Server Error", details: error.message });
        }
    },
    
    getGO95AuditData: function (req, res, next) {
        logger.info("##GO95## - get GO95 audit values");
        let query = queryFactory.fetchQuery('getGO95AuditData');
        let responseArr = new Array();
        let output = {};
        let params = {};
        let resArray = new Array();
        let id = req.query.id || null;

        if (_.isEmpty(id) || id == 'undefined' || id == null) {
            var err = new error("400", "Bad Request", "pm_list_itemId cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        params = {id}

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("400", "Something went wrong while getting GO95 audit data .", err + '');
                logger.debug("Error in getting GO95 planner audit data : " + err);
                resArray.push(err);
                output.Error = resArray;
                res.status(400).json(output);
            } else {
                res.status(200).json({auditLogs: result})
            }
        });
    },
};