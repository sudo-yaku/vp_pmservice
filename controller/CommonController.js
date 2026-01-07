var queryFactory = require('../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb = require('oracledb');
var createPMList = require('../model/PmList')
var XlsxPopulate = require('xlsx-populate');
var fs = require('file-system')
const sharp = require('sharp')
let pmListNamesArray = [];

module.exports = {

    getAllCommonFiles: function (req, res, next) {
        logger.info("##Vendor Portal## - Getting all common PMFiles");
        let query = queryFactory.fetchQuery('getCommonFilesList');
        let responseArr = new Array();
        let output = {};
        let pm_type = req.query.pmType;
        let year = req.query.year;
        let params = {};

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("400", "Not Found", "PM File not found");
                logger.debug("Error in getting all Files data: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(400).json(output);
            }
            else {
                let pmFilesData = [];
                for (let i = 0; i < result.length; i++) {
                    let type = result[i].FILE_TYPE.split(';base64,_')[1];
                    result[i].FILE_TYPE = type
                    let item = result[i]
                    let x = {
                        "PM_ATTACHMENTS_ID": item.ATTACHMENTS_ID,
                        "PM_LIST_ID": null,
                        "PM_LIST_ITEM_ID": null,
                        "ASSOCIATED_PM_LISTS": null,
                        "PM_LOCATION_UNID": null,
                        "PM_FILE_CATEGORY": item.FILE_CATEGORY,
                        "PM_FILE_NAME": item.FILE_NAME,
                        "PM_FILE_SIZE": item.FILE_SIZE,
                        "PM_FILE_TYPE": result[i].FILE_TYPE
                    }

                    pmFilesData.push(x);
                }
                logger.debug("Getting all PM Common Files:" + pmFilesData);

                res.status(200).json(pmFilesData);
            }
        });

    },

    getSyncedSitesInfo: function (req, res, next) {
        logger.info("##IOP/VP## - Getting all common site info");
        let query = queryFactory.fetchQuery('getSyncedSitesInfo');
        let responseArr = new Array();
        let output = {};
        let pmType = req.query.pmType;
        let submarket = req.query.submarket;
        let mgrId = req.query.mgrId || null;
        let unid = req.query.unid || null;
        let params = {};


        if (_.isEmpty(pmType) || pmType == 'undefined' || pmType == 'null') {
            var err = new error("400", "Bad Request", "Required param pmType ItemId cannot be null/undefined");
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

        if (_.isEmpty(mgrId) || mgrId == 'undefined' || mgrId == 'null') {
            var err = new error("400", "Bad Request", "Required param mgrId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        params = { submarket: submarket.toUpperCase(), pmType: pmType.toUpperCase() }
        let countQuery = '';

        if (pmType.toUpperCase() == 'POLE') {
            query = queryFactory.fetchQuery('getSyncedPoleInfo');
            let eqInfo = "'structure_type','pole_type','structure_built_date', 'structure_owner','psloc','UPDATED_SITE_LATITUDE','UPDATED_SITE_LONGITUDE','towertype','derived_last_inspection_type','last_pole_patrol_insp','last_pole_detailed_insp','inspection_type','next_pole_patrol_insp','next_pole_detailed_insp','pole_unid'"
            query += ` and c.EQUIPMENT_ATTRIBUTE_NAME in (${eqInfo})`   
            delete params.pmType
            if (unid) {
                query += ' and upper(b.EQUIPMENT_UNID)=:unid'
                params = { ...params, unid: unid.toUpperCase() }
            }
            countQuery = query.replace('a.*,b.EQUIPMENT_TYPE,b.SITE_UUID,c.*', 'count(*) as COUNT')
        } else {
            if (pmType.toUpperCase() == 'TOWER') {
                query = queryFactory.fetchQuery('getSyncedPoleInfo');
                query = query.replace('POLE', 'TOWER')
                let eqInfo = "'tower_managed_by','tower_struct_last_inspection','tower_struct_next_inspection','towertype'"
                query += ` and c.EQUIPMENT_ATTRIBUTE_NAME in (${eqInfo})`          
                delete params.pmType
                countQuery = query.replace('a.*,b.EQUIPMENT_TYPE,b.SITE_UUID,c.*', 'count(*) as COUNT')
            } else {
                mgrId = mgrId && mgrId.toLowerCase() && mgrId.split(",")
              
                query += ` and a.SITE_MANAGER_ID IN ('${mgrId.join("','")}')`

                if (unid) {
                    query += ' and upper(a.site_unid)=:unid'
                    params = { ...params, unid: unid.toUpperCase() }
                }
                countQuery = query.replace('a.*,d.*', 'count(*) as COUNT')
            }
        }

        oraUtil.execute(countQuery, params, function (err, result) {
            if (err) {
                err = new error("400", "Not Found", "No Site Data found");
                logger.debug("Error in getting all sites data: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(400).json(output);
            } else {

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("400", "Not Found", "No Site Data found");
                        logger.debug("Error in getting all sites data: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        res.status(400).json(output);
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
                        logger.debug("Getting all PM Site Files:" + sitesData.length);
                        res.status(200).json({ siteinfo: Object.values(siteinfo).map(i => Object.keys(i.EQUIPMENT_INFO).length > 0 ? { ...i, 'EQUIPMENT_INFO': Object.values(i.EQUIPMENT_INFO) } : i) });
                    }
                }, { maxRows: result[0].COUNT + 1000 });

            }
        });

    },

    getCompletedItemsAttributesData: function (req, res, next) {
        logger.info("Getting PM List Item attribute data");
        var query = queryFactory.fetchQuery('getCompletedItemsAttributesData');
        var responseArr = new Array();
        let itemId = req.query.pmListItem;
        var output = {};
        var params = {};
        let isAttachments = _.isEmpty(req.query.isAttachments) || req.query.isAttachments == 'undefined' || req.query.isAttachments == 'null' ? false : req.query.isAttachments == 'Y' ? true : false

        if (_.isEmpty(itemId) || itemId == 'undefined' || itemId == 'null') {
            var err = new error("400", "Bad Request", "Required param PM List ItemId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        params = [];
        params = itemId.split(',');
        for (let i = 0; i < params.length; i++)
            query += (i > 0) ? ", :" + i : ":" + i;
        query += ") ORDER BY vpr.PM_TMPLT_ATTR_ID"

        async.series([
            (callback) => {
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMLists");
                        logger.debug("Error in retriving PMLists: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err);
                    }
                    else {
                        let pmListItemData = [];
                        for (var i = 0; i < result.length; i++) {
                            pmListItemData.push(result[i]);
                        }
                        output['attributeData'] = pmListItemData;
                        callback();
                    }
                });
            },
            (callback) => {
                query = `select PM_LIST_ID, PM_LIST_ITEM_ID,PM_ATTACHMENTS_ID, PM_FILE_CATEGORY, PM_FILE_NAME, PM_FILE_TYPE from VENDORPM_ATTACHMENTS where PM_FILE_NAME not like '%pm_compressed%' and pm_list_item_id in (`
                for (let i = 0; i < params.length; i++)
                    query += (i > 0) ? ", :" + i : ":" + i;
                query += ')'
                oraUtil.execute(query, params, function (err, result1) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMListItem attachments data");
                        logger.debug("Error in retriving PMListItem attachments data: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err);
                    }
                    else {
                        let attachmentsData = result1.map((item, index) => {
                            let type = item.PM_FILE_TYPE.split(';base64,_');
                            type[0] += ';base64,'
                            return {
                                PM_LIST_ID: item.PM_LIST_ID, PM_LIST_ITEM_ID: item.PM_LIST_ITEM_ID, PM_ATTACHMENTS_ID: item.PM_ATTACHMENTS_ID, PM_FILE_CATEGORY: item.PM_FILE_CATEGORY,
                                PM_FILE_NAME: item.PM_FILE_NAME, PM_FILE_TYPE: type[1]
                            }
                        })
                        logger.debug("Getting all PM List Item Attachments Data:" + attachmentsData.length);
                        output['attachmentsData'] = attachmentsData;
                        if (!isAttachments) {

                            callback();
                        }
                        else {
                            return res.status(200).json(output)
                        }

                    }
                });
            },
            (callback) => {

                query = queryFactory.fetchQuery('getSubMarketandUnidByItemId')
                for (let i = 0; i < params.length; i++)
                    query += (i > 0) ? ", :" + i : ":" + i;
                query += ')'
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMListItem submarket, unid data");
                        logger.debug("Error in retriving PMListItem submarket, unid data: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err);
                    }
                    else {
                        if (result.length > 0) {
                            let pmListData = result[0];
                            logger.debug("Getting all PM List Item submarket, unid Data:");
                            output['submarketUnidData'] = pmListData;
                            callback();
                        } else {
                            err = new error("500", "Internal Server Error", "Error retriving PMListItem submarket, unid data");
                            logger.debug("Error in retriving PMListItem submarket, unid data: " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            callback(err);
                        }
                    }
                });
            },
            (callback) => {

                let url = config.opsTrackerService.url;
                let args = {
                    parameters: {
                        api_recordtype: 'custom_siteEquipment',
                        etype: 'HVAC', market: output['submarketUnidData'].MARKET, submarket: output['submarketUnidData'].SUB_MARKET,
                        mgrid: output['submarketUnidData'].MANAGER_ID, 'SiteUnid': output['submarketUnidData'].PM_ITEM_UNID
                    },
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                if (config.replaceOPSAPITOIOP === 'Y') {
                    url = config.iopServiceUrl + `/sitenest/iop/api/opsinv/equipmentInfo/HVAC`
                    args.parameters = {
                        site_unid: output['submarketUnidData'].PM_ITEM_UNID,
                        area: output['submarketUnidData'].MARKET,
                        region: output['submarketUnidData'].SUB_MARKET,
                        mgr_id: output['submarketUnidData'].MANAGER_ID
                    }
                }
                restClient.get(url, args, function (data, response) {
                    logger.info("## IOP ## => Data Retrived :");
                    logger.debug(`## IOP ## => sites data retrieved`);
                    output['sitesInfo'] = data && data.data && data.data.listitems ? data.data.listitems : [];
                    callback()
                });
            }], function (err, result) {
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

    uploadAttachment: async function (req, res, next) {
        let sequenceQuery = queryFactory.fetchQuery('getAttachmentSequence');
        let responseArr = new Array();
        let output = {};
        let reqBody = req.body;
        let update = false
        if (req.query && req.query.isUpdate) {
            update = req.query.isUpdate
            if (_.isEmpty(update) || update == 'undefined' || update == 'null') {
                var err = new error("400", "Bad Request", "Update param cannot be null/undefined/empty");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            } else {
                update = (update == 'true');
            }
        }
        let isCommonFile = req.query.isCommonFile || null
        if (isCommonFile) {
            sequenceQuery = queryFactory.fetchQuery('getVPFilesAttachmentSequence');
        }
        let params = {};

        let successCount = 0;
        var self = this;

        if (_.isEmpty(reqBody) || reqBody == 'undefined' || !(req.body.fileList && req.body.fileList.length > 0)) {
            var err = new error("400", "Bad Request", "File data cannot be null/undefined/empty");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        let compressedFiles = [];
        for (i in reqBody.fileList) {
            let file = reqBody.fileList[i];

            let compressedFileName = file.PM_FILE_NAME.split('.')[0];
            let fileType = file.PM_FILE_TYPE;
            if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(fileType.toLowerCase())) {

                let buff = Buffer.from(file.PM_FILE_DATA.split('base64,')[1], 'base64');
                compressedFileName = compressedFileName + '_pm_compressed';
                try {
                    let compBuffData = await sharp(buff).resize(320, 340).toBuffer();
                    compressedFiles.push({
                        ...file, PM_FILE_SIZE: Buffer.byteLength(compBuffData) + '',
                        PM_FILE_DATA: file.PM_FILE_DATA.split('base64,')[0] + 'base64,' + compBuffData.toString('base64'),
                        PM_FILE_NAME: compressedFileName
                    })

                } catch (err) {
                    console.log("in compressed file err", err);
                }
            }
        }
        reqBody.fileList = [...reqBody.fileList, ...compressedFiles]

        reqBody.fileList.forEach((item, index) => {
            if (isCommonFile) {
                if (!update) {
                    oraUtil.execute(sequenceQuery, params, function (err, result, outbinds, rowsAffected) {
                        if (err) {
                            err = new error("400", "Not Found", "Error getting attachemnts sequence ");
                            logger.debug("Error getting attachemnts sequence : " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            res.status(400).json(output);
                        }
                        else {
                            let nextValue = result[0].NEXTVAL;

                            self.uploadAttachmentWithSequenceId(reqBody.fileList[index], nextValue, res, function (data) {
                                if (data) {
                                    successCount = successCount + 1;
                                    if (successCount == reqBody.fileList.length) {
                                        res.status(200).json({ result: 'All files uploaded successfuly' })
                                    }
                                }
                            }, isCommonFile)
                        }
                    });
                } else {
                    self.uploadAttachmentWithSequenceId(reqBody.fileList[index], null, res, function (data) {
                        if (data) {
                            successCount = successCount + 1;
                            if (successCount == reqBody.fileList.length) {
                                res.status(200).json({ result: 'All files uploaded successfuly' })
                            }
                        }
                    }, isCommonFile)
                }
            } else {
                if (!update) {
                    oraUtil.execute(sequenceQuery, params, function (err, result, outbinds, rowsAffected) {
                        if (err) {
                            err = new error("400", "Not Found", "Error getting attachemnts sequence ");
                            logger.debug("Error getting attachemnts sequence : " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            res.status(400).json(output);
                        }
                        else {
                            let nextValue = result[0].NEXTVAL;

                            self.uploadAttachmentWithSequenceId(reqBody.fileList[index], nextValue, res, function (data) {
                                if (data) {
                                    successCount = successCount + 1;
                                    if (successCount == reqBody.fileList.length) {
                                        (next && res == null) ? next({ result: 'All files uploaded successfuly' }, null) :
                                            res.status(200).json({ result: 'All files uploaded successfuly' })
                                    }
                                }
                            })
                        }
                    });
                } else {
                    self.uploadAttachmentWithSequenceId(reqBody.fileList[index], null, res, function (data) {
                        if (data) {
                            successCount = successCount + 1;
                            if (successCount == reqBody.fileList.length) {
                                res.status(200).json({ result: 'All files uploaded successfuly' })
                            }
                        }
                    })
                }
            }
        })
    },

    uploadAttachmentWithSequenceId: function (fileData, sequence, res, callback, isCommonFile = null) {
        let uploadQuery = sequence ? queryFactory.fetchQuery('uploadAttachment') : queryFactory.fetchQuery('updateAttachment');
        let responseArr = new Array();
        let output = {};

        let fileBlob = fileData.PM_FILE_DATA;
        fileBlob = fileBlob.split(';base64,')
        let buffData = Buffer.from(fileBlob[1], 'base64');

        let isUpdate = !sequence

        if (isUpdate) {
            sequence = fileData.PM_ATTACHMENTS_ID
            logger.info(sequence)
            if (!sequence) {
                var err = new error("400", "Bad Request", "File PM_ATTACHMENTS_ID cannot be null/undefined/empty");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }
        } else {
            if (!isCommonFile) {
                if (fileData.ASSOCIATED_PM_LISTS[0] !== ',') {
                    fileData.ASSOCIATED_PM_LISTS = ',' + fileData.ASSOCIATED_PM_LISTS
                }
                if (fileData.ASSOCIATED_PM_LISTS[fileData.ASSOCIATED_PM_LISTS.length - 1] !== ',') {
                    fileData.ASSOCIATED_PM_LISTS += ','
                }

                fileData.ASSOCIATED_PM_LISTS = (fileData.ASSOCIATED_PM_LISTS).replace(/,/g, '|^');
            }
        }

        let params = {
            PM_ATTACHMENTS_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: sequence || null },
            PM_LIST_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: fileData.PM_LIST_ID || null },
            PM_LIST_ITEM_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: fileData.PM_LIST_ITEM_ID || null },
            PM_LOCATION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: fileData.PM_LOCATION_UNID || null },
            PM_FILE_CATEGORY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: fileData.PM_FILE_CATEGORY },
            PM_FILE_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: fileData.PM_FILE_NAME },
            PM_FILE_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: fileBlob[0] + ';base64,_' + fileData.PM_FILE_TYPE },
            PM_FILE_SIZE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: fileData.PM_FILE_SIZE },
            PM_FILE_DATA: { type: oracledb.BUFFER, dir: oracledb.BIND_IN, val: buffData },
            ASSOCIATED_PM_LISTS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: fileData.ASSOCIATED_PM_LISTS || null },
            LAST_UPDATED_BY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: fileData.LAST_UPDATED_BY }
        };

        if (!isCommonFile) {
            if (isUpdate) {
                delete params.PM_LIST_ID
                delete params.PM_FILE_CATEGORY
                delete params.PM_LIST_ITEM_ID
                delete params.PM_LOCATION_UNID
                delete params.ASSOCIATED_PM_LISTS
            }
        } else {
            logger.info(sequence)
            uploadQuery = isUpdate ? queryFactory.fetchQuery('updateVPFilesAttachment') : queryFactory.fetchQuery('uploadVPFilesAttachment');
            logger.info(uploadQuery)
            if (isUpdate) {
                delete params.PM_LIST_ID
                delete params.PM_FILE_CATEGORY
                delete params.PM_LIST_ITEM_ID
                delete params.PM_LOCATION_UNID
                delete params.ASSOCIATED_PM_LISTS
            } else {
                delete params.PM_LIST_ID
                delete params.PM_LIST_ITEM_ID
                delete params.PM_LOCATION_UNID
                delete params.ASSOCIATED_PM_LISTS
            }

        }

        oraUtil.execute(uploadQuery, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("400", "Not Found", "Error inserting Attachments");
                logger.debug("Error inserting PM Attachments: " + err);
                responseArr.push(err);
                output.errors = responseArr;
                res.status(400).json(output);
            }
            else {
                callback('result');
            }
        }, { rollbackNeeded: true });

    },

    getAttachments: function (req, res, next) {
        let query = queryFactory.fetchQuery('getAttachments');
        let resArray = new Array();
        let pm_list_id = req.query.pmListId || null;
        let pm_list_item_id = req.query.pmListItemId;
        let attachmentId = req.query.attachmentId || null;
        let name = req.query.name || null;
        let category = req.query.category;
        let isCommonFile = req.query.isCommonFile || null
        let output = {};
        let params = {};

        if (_.isEmpty(pm_list_id) || pm_list_id == 'undefined' || pm_list_id == 'null') {
            if (!isCommonFile) {
                var err = new error("400", "Bad Request", "pmListId cannot be null/undefined/empty");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
        }

        if (_.isEmpty(category) || category == 'undefined' || category == 'null') {
            var err = new error("400", "Bad Request", "Category cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        !isCommonFile ?
            params = {
                pmListId: '%|^' + pm_list_id + '|^%', category
            } : params = { category }

        if (category == 'VP') {
            if (_.isEmpty(pm_list_item_id) || pm_list_item_id == 'undefined' || pm_list_item_id == 'null') {
                var err = new error("400", "Bad Request", "pmListItemId cannot be null/undefined/empty");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            if (attachmentId) {
                attachmentId *= 1;
            }
            params["pmListItemId"] = pm_list_item_id;
            query += ' and PM_LIST_ITEM_ID=:pmListItemId';
            if (attachmentId) {
                params['attachmentId'] = attachmentId;
                query += ' and PM_ATTACHMENTS_ID = :attachmentId'
            }
        }

        if (isCommonFile) {
            if (_.isEmpty(name) || name == 'undefined' || name == 'null') {
                var err = new error("400", "Bad Request", "name cannot be null/undefined/empty");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            query = queryFactory.fetchQuery('getVPFileAttachments');
            if (name) {
                params['name'] = name;
                query += ' and FILE_NAME = :name'
            }
        }

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("400", "Not Found", "PMType attributes are not found");
                logger.debug("Error in getting all PMType attributes: " + err);
                resArray.push(err);
                output.Error = resArray;
                res.status(400).json(output);
            }
            else {
                result = result.map((item, index) => {
                    if (isCommonFile) {
                        let type = item.FILE_TYPE.split(';base64,_');
                        type[0] += ';base64,'
                        let responseData = {
                            "PM_ATTACHMENTS_ID": item.ATTACHMENTS_ID,
                            "PM_LIST_ID": null,
                            "PM_LIST_ITEM_ID": null,
                            "ASSOCIATED_PM_LISTS": null,
                            "PM_LOCATION_UNID": null,
                            "PM_FILE_CATEGORY": item.FILE_CATEGORY,
                            "PM_FILE_NAME": item.FILE_NAME,
                            "PM_FILE_SIZE": item.FILE_SIZE,
                            "PM_FILE_DATA": type[0] + ((item.FILE_DATA).toString('base64')),
                            "PM_FILE_TYPE": type[1]
                        }
                        if (category == 'VP_IOP') {
                            return { ...item, FILE_DATA: type[0] + ((item.FILE_DATA).toString('base64')), FILE_TYPE: type[1] }
                        } else {
                            return responseData
                        }
                    } else {
                        let type = item.PM_FILE_TYPE.split(';base64,_');
                        type[0] += ';base64,'
                        let idsList = item.ASSOCIATED_PM_LISTS.split('|^')
                        idsList = (idsList.slice(1, idsList.length - 1)).join(',');
                        return { ...item, PM_FILE_DATA: type[0] + ((item.PM_FILE_DATA).toString('base64')), PM_FILE_TYPE: type[1], ASSOCIATED_PM_LISTS: idsList }
                    }
                })
                res.status(200).json({ result });
            }
        });
    },

    updateSiteInfoData: function (req, res, next) {
        let query = queryFactory.fetchQuery('updateSiteInfoData');
        let resArray = new Array();
        let data = req.body || null
        let output = {};
        let params = {};

        if (_.isEmpty(data) || data == 'undefined' || data == 'null') {
            var err = new error("400", "Bad Request", "Body payload cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            if (!data.siteEquipmentInfo || data.siteEquipmentInfo.length == 0) {
                data.siteEquipmentInfo = [{
                    "SITE_UNID": null,
                    "EQUIPMENT_UNID": null,
                    "EQUIPMENT_ATTR_NAME": null,
                    "EQUIPMENT_ATTR_VALUE": null,
                    "LAST_UPDATED_BY": null
                }];
            }
        }

        let SITE_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.siteEquipmentInfo.map(item => item.SITE_UNID || null) };
        let EQUIPMENT_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.siteEquipmentInfo.map(item => item.EQUIPMENT_UNID || null) };
        let EQUIPMENT_ATTR_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.siteEquipmentInfo.map(item => item.EQUIPMENT_ATTR_NAME || null) };
        let EQUIPMENT_ATTR_VALUE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.siteEquipmentInfo.map(item => item.EQUIPMENT_ATTR_VALUE || null) };
        let LAST_UPDATED_BY_SITE_INFO = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.siteEquipmentInfo.map(item => item.LAST_UPDATED_BY || null) };

        params = {
            SITE_UNID,
            EQUIPMENT_UNID,
            EQUIPMENT_ATTR_NAME,
            EQUIPMENT_ATTR_VALUE,
            LAST_UPDATED_BY_SITE_INFO,
            SITE_DATA_LENGTH: { dir: oracledb.BIND_IN, type: oracledb.NUMBER, val: data.siteEquipmentInfo.length },

            RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
        }

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                let errorList = (err + '').split('\n');
                logger.info("Error in updating sites info data: " + errorList);
                let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20003') || errorDetails.includes('ORA-20002')))
                errorData ? (errorData = errorData.split(':')[2]) : errorData = errorList;
                err = new error("400", "Something went wrong while updating site data.", "" + errorData);
                logger.debug("Error in updating sites info data: " + err);
                resArray.push(err);
                output.errors = err;
                res.status(400).json(output);
            }
            else {
                res.status(200).json(outbinds);
            }
        }, { rollbackNeeded: true });
    },

    syncSitesWithOtherPMService: function (parameters) {
        logger.debug("## SitesSync ## =>Syncing sites for the created pmList :");
        let output = {};
        let resArray = new Array();

        var url = config.PMList.siteSyncVPPMServiceUrl + '/vppm/syncSitesData';
        var args = {
            parameters,
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };

        restClient.get(url, args, function (data, response) {
            logger.debug("## SitesSync ## => Data Retrived :");
            logger.info(url, args);
            if (data) {
                logger.info(`## SiteSyncUp  ## => Completed the sites syncup :`);
            } else {
                logger.error("## Sites Syncup failed ##")
            }
        }, function (err) {
            logger.debug("## SiteSyncUp ## => Something went wrong while syncing pmType Submarket List data ");
            let err1 = new error("500", "Internal server error", "Internal server error occured while syncing the List");
        });
    },

    sendEmailsWithBody: function (req, res, next) {
        let emailData = req.body;
        let url = config.oneNotificationEmail.url;
        let body = {};
        let subject = {};

        logger.info('Received request to send emails for', emailData.recipients);
        if (config.devDistro.emails) {
            emailData.recipients = [config.devDistro.emails];
        }
        if (config.devDistro.emails) {
            emailData.cc = [config.devDistro.emails];
        }
        body = {
            "body": emailData.bodyData,
            "from": "Vendor Portal",
            "sourceName": "Vendor Portal",
            "transactionId": "Transaction_VP_PMService",
            "recipients": emailData.recipients,
            "cc": emailData.cc,
            "subject": emailData.subject
        }

        if(process.env.NODE_ENV !== "production"){
            body.subject = 'NON PROD- '+ body.subject
        }

        let args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": config.oneNotificationEmail.token
            },
            data: body
        };

        logger.info('Sending email to ' + body.recipients + ' for ' + body.subject);

        restClient.post(url, args, function (resdata) {
            logger.info('sent email')
            logger.info(resdata)
            let resp = JSON.stringify(resdata);
            logger.info(" Email sent" + resp);
            res.status(200).json({ resp });
            next();
        }, function (err) {
            logger.info('sent email failed', err)
            logger.info(" Something went wrong while sending status email" + err);
            res.status(500).json({ resp: err });
            next();
        });
    },

    sendStatusEmailNotification: function (type = null, sendEmailTo = [], reqData = {}, callback) {
        let url = config.oneNotificationEmail.url;
        let email = config.devDistro.emails ? [config.devDistro.emails] : sendEmailTo;
        let bodyData = '';
        let subject = null;

        logger.info('Original email request is for ' + sendEmailTo.join() + ' . Now sending to ' + email.join());

        if (type == 'bulkPOBuyerNotifier') {
            if (sendEmailTo.length > 1) {
                bodyData = `<p> ${reqData.vendorName} has submitted a request to create bulk PO for ${reqData.poRefName}.</p><p> Please log in to IOP vendor PM dashbaord to review the details and take action. </p>`
            } else {
                bodyData = `<p> ${reqData.vendorName} has submitted a request to create bulk PO for ${reqData.poRefName}.</p><p> Please log in to IOP vendor PM screen in VWRS dashboard to review the details and take action. </p>`
            }
            subject = 'Vendor Bulk PO Request'
        }

        if (type == 'bulkPOVendorNotifier') {
            let actionText = ''
            let todayDate = moment().format('MM/DD/YYYY');
            reqData.status == 'IN PROGRESS' ? actionText = 'approved and requested PO' : actionText = 'denied'
            bodyData = `<p> The bulk PO request for ${reqData.poRefName} submitted on ${todayDate}
             has been ${actionText} by ${reqData.buyer}. </p>`;
            subject = 'Vendor Bulk PO request status';
        }

        if (!subject) {
            callback(null, 'Not a valid request for BulkPO Email')
        } else {
            let testSubject = '';
            if (config.devDistro.emails) {
                testSubject = 'NON PROD TEST EMAIL DELETE LATER- ' + sendEmailTo.join();
                email = [config.devDistro.emails || 'VENDORPORTALDEVEMAILS@one.verizon.com']
            }

            let body = {
                "body": bodyData,
                "from": "Vendor Portal",
                "sourceName": "Vendor Portal",
                "transactionId": "Transaction_VP_PMService",
                "recipients": email,
                "subject": testSubject + subject
            }

            var args = {
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                    "Authorization": config.oneNotificationEmail.token
                },
                data: body
            };

            logger.info('Sending email to ' + body.recipients.join() + ' for ' + body.subject);

            restClient.post(url, args, function (resdata) {
                logger.info('sent email')
                logger.info(resdata)
                let resp = JSON.stringify(resdata);
                logger.info("## Bulk PO ## - Email sent" + resp);
                callback('success', null)
            }, function (err) {
                logger.info('sent email failed', err)
                logger.info("## BULK PO ## -  Something went wrong while sending status email for vendor/buyer :" + err);
                callback(null, err)
            });
        }
    },
    deleteUserContact: function (req, res, next) {
        logger.info("Request for user Contact deletion");
        var query = queryFactory.fetchQuery('deleteUserContact');
        var responseArr = new Array();
        let contactUnid = req.params.contactUnid;
        let contactId = req.params.contactId || null;
        var output = {};
        var params = {};
        let source = req.body.source || 'VP'
        let lastUpdatedBy = req.body.lastUpdatedBy || 'VP'
        if (_.isEmpty(contactUnid) || contactUnid == 'undefined' || contactUnid == 'null') {
            var err = new error("400", "Bad Request", "Required param contactUnid cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        params = { contactUnid };
        if(contactId){  
            this.deleteUserFromIvr(contactId,function (data, err){ 
                logger.info(data+err)
            })
            if(source === 'IOP'){
                this.unlinkUserFromIOP(contactId,lastUpdatedBy,function (data, err){ 
                    logger.info(data+err)
                })
            }
        }
        this.deleteUserFromIsso(contactUnid,function (data, err){  
          
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err || rowsAffected == 0) {
                logger.info("Error deleting vendor user profile: " + err);
                err = new error("500", "Internal Server Error", "Error deleting vendor user profile,");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            } else {
                logger.info("Deletion completed: " + rowsAffected)
                res.status(200).json({ result, outbinds, rowsAffected });
            }
        }, { autoCommit: true, rollbackNeeded: true });
        })
    },
    unlinkUserFromIOP: function (contactId, lastUpdatedBy, callback) {
        logger.info("Request for user Contact unlinking from IOP");
        let query = queryFactory.fetchQuery('unLinkUser');
        
        if (_.isEmpty(contactId) || contactId == 'undefined' || contactId == 'null') {
            var err = new error("400", "Bad Request", "Required param contactId cannot be null/undefined");
            callback(null, err);
        }
        let params = { opstrackerUserId: contactId, lastUpdatedBy: lastUpdatedBy };
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err || rowsAffected == 0) {
                logger.info("Error unlinking vendor user profile: " + err);
                err = new error("500", "Internal Server Error", "Error unlinking vendor user profile,");
                callback(null, err);
            } else {
                logger.info("Unlinking completed: " + rowsAffected)
                callback({ message: 'SUCCESS' });
            }
        }, { autoCommit: true, rollbackNeeded: true });
    },
    deleteUserFromIsso : function(contactUnid, callback){
        logger.info("Deleting user from isso for unid: "+ contactUnid)
        let query = queryFactory.fetchQuery('userIssoId');
        let responseArr = new Array();
        let output = {};
        let params = {contactUnid};
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
        if (err) {
            logger.info("Error while getting isso user id: " + err);
            err = new error(500, "Internal Server Error", "Error while getting isso user id");
            responseArr.push(err);
            output.errors = responseArr;
            callback(null, err);
        } else {
            if(result.length == 0){
                logger.info("There is no isso user id for contact unid: " + contactUnid);
                callback({result});
            }
            else{
                let issoUserId = result.map(i => i.ISSO_USERID)
                logger.info(`successfully retrieved isso id ${issoUserId.toString()} from db`)

                var url = config.PMList.vpIssoUrl + `v1/user/${issoUserId[0]}`
                var args = {
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## ISSO get user ## => URL :"+ url);
                restClient.get(url, args, function (data, response) {
                    logger.info("## VP ## => Channel retrieved from SSO :" + data.channel);
                    if (data.channel === 'NetworkVendorPortal') {
                        let deleteUrl = url + `/delete`
                        logger.info("## ISSO delete user ## => URL :"+ deleteUrl);
                        restClient.remove(deleteUrl, args, function (data2, response) {
                            if (data2.code != '200 OK') {
                                logger.info("Error in deleting user from isso" + data2.message)
                                let err1 = new error(404, "Not Found", data2.message);
                                responseArr.push(err1);
                                output.errors = responseArr;
                                callback(null, err1);
                            }
                            else{
                            logger.info(data2.message)
                            callback({message : 'SUCCESS'});
                            }
                        }, function (err) {
                            logger.info("## VP ## => Something went wrong while deleting the user in ISSO: " + err);
                            let err1 = new error(500, "Internal server error", "Internal server error occured while deleting the user in ISSO");
                            responseArr.push(err1);
                            output.errors = responseArr;
                            callback(null,err1);
                        });
                    }
                   
                    else if (data.code && data.message === 'User ID may not exist') {
                        logger.info(data.message)
                        callback(data);
                    }
                    else {
                        logger.info("## VP ## => Error from getting the user in SSO: " + data);
                        let err1 = new error(404, "Not Found", data.message);
                        responseArr.push(err1);
                        output.errors = responseArr;
                        callback(null, err1);
                    }

                }, function (err) {
                    logger.info("## VP ## => Something went wrong while getting the user in SSO: " + err);
                    let err1 = new error(500, "Internal server error", "Internal server error occured while getting the data from SSO");
                    responseArr.push(err1);
                    output.errors = responseArr;
                    callback(null, err1);
                });

            }
        }
        });
    },
    deleteUserFromIvr: function (contactId, callback) {
        logger.info("Deleting user from IVR for contact id: " + contactId)
        let responseArr = new Array();
        let output = {};
        let url = `${config.ivrServiceUrl}/tech/deleteIVRUser`
        var args = {
            parameters: {},
            headers: {
                'Content-Type': 'application/json',
                "Accept": "application/json",
                "login": 'S-iopvp',
                "userId": contactId
            },
        };

        logger.info("## IVR delete user ## => URL :" + url);
        restClient.remove(url, args, function (data2, response) {
            console.log("ivr resp",data2);
            if (data2.code != '200 OK') {
                logger.info("Error in deleting user from IVR" + data2.message)
                let err1 = new error(404, "Not Found", data2.message);
                responseArr.push(err1);
                output.errors = responseArr;
                callback(null, err1);
            }
            else {
                logger.info(data2.text)
                callback({ message: 'SUCCESS' });
            }
        }, function (err) {
            logger.info("## VP ## => Something went wrong while deleting the user in IVR: " + err);
            let err1 = new error(500, "Internal server error", "Internal server error occured while deleting the user in IVR");
            responseArr.push(err1);
            output.errors = responseArr;
            callback(null, err1);
        });
    }
}
