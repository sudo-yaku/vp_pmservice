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
const tower=require('./TowerInspection');

module.exports ={
generateData:function(req,res,next){
    let self=this;
    var query=queryFactory.fetchQuery('getPMPdfDate');
    let params={}
    let output={}
    let Pdf = [];
    let flag=0
    
        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMListItemss");
                logger.info("Error in retriving PMListItemss: " + err);
                res.status(400).json(err)
            }
            else {
                flag+=1;
                //console.log(result)
                for (let i = 0; i < result.length; i++) {
                    self.autoPdfGenerator(result[i],res,function(data,err){
                        
                        output['pdf']=data;
                        Pdf.push(output['pdf']);
                    });
                    
                }
              
                  
            }
            if(res){
                res.status(200).json(Pdf)
            }
        })
    },

    autoPdfGenerator:function(req,res,cb){
        logger.info("##Vendor Portal## - Getting all PM List Items based on PM type");
        let itemId=(req.PM_LIST_ID)?req.PM_LIST_ID:req.query.pmListIds;
        let itemIds='';
        itemIds+=itemId;
        let pmlistItemIds=(req.PM_LIST_ITEM_ID)?req.PM_LIST_ITEM_ID:req.query.itemid;
        let pmlistItemId='';
        pmlistItemId+=pmlistItemIds;
        let pmtype=(req.EQUIPMENT_TYPE)?req.EQUIPMENT_TYPE:req.query.pmtype;
        let vendor_id=(req.VENDOR_ID)?req.VENDOR_ID:req.query.vendor_id;
        let pmlistname=(req.PM_LIST_NAME)?req.PM_LIST_NAME:req.query.pmlistname;
        let vendorname=(req.VENDOR_NAME)?req.VENDOR_NAME:req.query.vendorname;
        let responseArr = new Array();
        let output = {};
        let flag=(req.PM_LIST_ID)?0:1;
        async.series([
            (callback)=>{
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
            },
            
            (callback)=>{
                var query = queryFactory.fetchQuery('getPMListsForVP');
                let params=[]
                params = params.concat(vendor_id);
               
                    year = new Date().getUTCFullYear()
                
                pm_type=pmtype
                params = params.concat(year)
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMListItemss");
                        logger.debug("Error in retriving PMListItemss: " + err);
                        callback(err);
                    }
                    else {
                        console.log(result)
                        let pmLists = [];
                        for (let i = 0; i < result.length; i++) {
                            if(result[i]['PM_LIST_ID']==itemIds)
                            pmLists.push(result[i]);
                        }
                        logger.info("Getting all PM List Items:" + pmLists);

                        output['pmLists'] = pmLists;
                        callback();
                    }
                });

            },
            (callback)=>{
                var query = queryFactory.fetchQuery('getAllPMListItemsForVP');
               itemIds = itemIds.split(',');
                params = itemIds;
                for (let i = 0; i < itemIds.length; i++)
                    query += (i > 0) ? ", :" + i : ":" + i;
                query += ")";
                
                params = itemIds;
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMLists");
                        logger.debug("Error in retriving PMLists: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err);
                    }
                    else {
                        var pmListItems = [];
                        for (var i = 0; i < result.length; i++) {
                            pmListItems.push(result[i]);
                        }
                        logger.info("Getting all PM List Items:" + pmListItems);
                        pmListItems=pmListItems.filter(i=>i.PM_LIST_ITEM_ID==`${pmlistItemId}`);
                        output['listItems']=pmListItems
                        callback()
                        // res.status(200).json({ listItems: pmListItems });
                    }
                });
            },
            (callback)=>{
                let query = queryFactory.fetchQuery('getPMInspectionAttributes');
                
                if(pmtype=='HVAC'){
                    let template_name ='PM_DYNMHVACTEMPALTE';
                    console.log(output['listItems'])
                    let site_unid = output['listItems']["PM_ITEM_UNID"];
                    params = { pm_type: pmtype.toUpperCase(), template_name: template_name.toUpperCase() }
                    oraUtil.execute(query, params, function (err, result) {
                        if (err) {
                            err = new error("400", "Not Found", "Error getting Attribute data for given Pm type");
                            logger.debug("Error getting Attribute data for given Pm type : " + err);
                            responseArr.push(err);
                            output.errors = responseArr;
                            callback(err)
                        }
                        else {
                            attributeData = [];
                            for (let i = 0; i < result.length; i++) {
                                attributeData.push(result[i]);
                            }
                            logger.info("Getting all PM Attribute values:" + attributeData);
                            output['attributeResult']=attributeData;
                            callback()
                        }
                    });
                    

                }
                else{
                    callback();
                }
            },
            (callback)=>{
                var query = queryFactory.fetchQuery('getCompletedItemsAttributesData');
                params = [];
                params = pmlistItemId.split(',');
                for (let i = 0; i < params.length; i++)
                    query += (i > 0) ? ", :" + i : ":" + i;
                query += ") ORDER BY vpr.PM_TMPLT_ATTR_ID"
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
            (callback)=>{
                params = [];
                params = pmlistItemId.split(',');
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
                      callback();

                    }
                });
            },
            (callback)=>{
                params = [];
                params = pmlistItemId.split(',');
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
            (callback)=>{
                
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
                        area: output['submarketUnidData'].MARKET,
                        region: output['submarketUnidData'].SUB_MARKET,
                        mgr_id: output['submarketUnidData'].MANAGER_ID,
                        site_unid: output['submarketUnidData'].PM_ITEM_UNID
                    }
                }
                restClient.get(url, args, function (data, response) {
                    logger.info("## IOP ## => Data Retrived :");
                    logger.debug(`## IOP ## => sites data retrieved`);
                    output['sitesInfo'] = data.data.listitems;
                    callback()
                });
                
               
            },
            (callback)=>{
                if(pmtype=='HVAC'){
                    let params = [];
                query = queryFactory.fetchQuery('getCompletedTowerInspectionData')
                let pmListId=itemIds[0]
                params = { pmlistItemId,pmListId }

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
                        logger.info("Getting all completed tower inspection data:" + attributeData);
                        output['towerAttributeData'] = attributeData;
                        output['towerAttributeDataFromOpstracker'] = null;
                            callback();
                        }
                    
                });
                }
                else{
                    var url=config.iopServiceUrl+`site/${output['listItems'][0]['PM_ITEM_UNID']}/genInfo`
                    args={
                        parameters:{
                            unid:output['listItems'][0]['PM_ITEM_UNID']
                        }
                    }
                    restClient.get(url, args, function (data, response) {
                        logger.info("## IOP ## => Data Retrived :");
                        logger.debug(`## IOP ## => sites data retrieved`);
                        output['genData'] = data['generators'];
                        callback()
                    });
                }
                
            },
            
            (callback)=>{
                if(pmtype=='HVAC')callback();
                else{
                let query = queryFactory.fetchQuery('getPMTypeTemplateAttributes');
                let responseArr = new Array();
                let params = {};
                let type='GENERATOR PM'
                    params = { pm_type: type.toUpperCase() }
                
        
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("400", "Not Found", "PMType attributes are not found");
                        logger.debug("Error in getting all PMType attributes: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err)
                    }
                    else {
                        let pmTypeAttributeList = [];
                        for (let i = 0; i < result.length; i++) {
                            pmTypeAttributeList.push(result[i]);
                        }
                        logger.info("Getting all PM Attribute values:" + pmTypeAttributeList);
                        // res.status(200).json(pmTypeAttributeList);
                        output['pmTypeAttributeList']=pmTypeAttributeList
                        callback();
                    }
                });
            }


            },
            // (callback)=>{
            //     if(pmtype=='HVAC')callback();
            //     else{
                    
            //         pmsubmit={
            //         "PMDetailsInput": {
            //             "updatedData":output['pmTypeAttributeList'],
                        
            //         } 
            
            //     }
            // let resArray=new Array(); 
            // let insertedData = pmsubmit.PMDetailsInput.updatedData;
            // console.log(insertedData)
            // if(insertedData && insertedData.length>0){
            //     for(let i=0;i<insertedData.length;i++){
            //         insertedData[i]['PM_LIST_ID']=output['listItems'][0]['PM_LIST_ID'];
            //         insertedData[i]['PM_LIST_ITEM_ID']=output['listItems'][0]['PM_LIST_ITEM_ID'];
            //         insertedData[i]['LAST_UPDATED_BY']=output['listItems'][0]['LAST_UPDATED_BY']
            //     }

            // let unique_pm_list_item_combinations = {};
            // let UNQ_PM_LIST_ID = [];
            // let UNQ_PM_LIST_ITEM_ID = [];
            // let UNQ_LAST_UPDATED_BY = [];
            // insertedData.forEach(i => {
            //     if (!unique_pm_list_item_combinations[i.PM_LIST_ID + '-' + i.PM_LIST_ITEM_ID]) {
            //         unique_pm_list_item_combinations[i.PM_LIST_ID + '-' + i.PM_LIST_ITEM_ID] = [i.PM_LIST_ID, i.PM_LIST_ITEM_ID, i.LAST_UPDATED_BY];
            //     }
            // })
    
            // Object.values(unique_pm_list_item_combinations).forEach(i => {
            //     UNQ_PM_LIST_ID.push(i[0]);
            //     UNQ_PM_LIST_ITEM_ID.push(i[1]);
            //     UNQ_LAST_UPDATED_BY.push(i[2]);
            // })
            // let query = queryFactory.fetchQuery('inserPMTypeAttributesValues');
    
            // params = {
            //     "PM_LIST_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_LIST_ID) },
            //     "PM_LIST_ITEM_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_LIST_ITEM_ID) },
            //     "PM_TEMPLATE_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TEMPLATE_ID) },
            //     "PM_TMPLT_ATTR_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_ID) },
            //     "PM_TMPLT_ATTR_NAME": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_NAME) },
            //     "PM_TMPLT_ATTR_UNID": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_UNID) },
            //     "PM_TMPLT_ATTR_OLD_VALUE": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_OLD_VALUE) },
            //     "PM_TMPLT_ATTR_NEW_VALUE": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_NEW_VALUE) },
            //     "PM_TMPLT_ATTR_NEW_VALUE_SENT": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_NEW_VALUE_SENT) },
            //     "PM_TMPLT_ATTR_ACTION": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.PM_TMPLT_ATTR_ACTION) },
            //     "LAST_UPDATED_BY": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: insertedData.map(item => item.LAST_UPDATED_BY) },
            //     "ITEMCOUNT": insertedData.length,
    
            //     "UNQ_PM_LIST_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: UNQ_PM_LIST_ID },
            //     "UNQ_PM_LIST_ITEM_ID": { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: UNQ_PM_LIST_ITEM_ID },
            //     "UNQ_LAST_UPDATED_BY": { type: oracledb.STRING, dir: oracledb.BIND_IN, val: UNQ_LAST_UPDATED_BY },
            //     "UNQ_ITEMCOUNT": UNQ_PM_LIST_ITEM_ID.length,
            //     "RESULT_MSG": { dir: oracledb.BIND_OUT, type: oracledb.STRING }
            // }
    
            // oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            //     if (err) {
            //         let errorList = (err + '').split('\n');
            //         let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20002') || errorDetails.includes('ORA-20003')));
            //         errorData ? (err = errorData.split(':')[2]) : err + '';
            //         err = new error("400", "Something went wrong while inserting PMType Attributes values.Please check the data.", "" + errorData);
            //         logger.debug("Error in inserting VP Attribute data: " + err);
            //         resArray.push(err);
            //         output.Error = resArray;
            //        // res.status(400).json(output);
            //        callback(err)
            //     }
            //     else {
            //         // res.status(200).json(outbinds);
            //         output['genoutbinds']=outbinds;
            //         callback();
            //     }
            // }, { rollbackNeeded: true });

            //  }
            //  else{
            //     logger.info(`${itemIds},${pmtype},${pmlistItemId}--not having attribute data`);
            //     callback();
            //  }
            // }
            // },
            //  (callback)=>{
            //     var query = queryFactory.fetchQuery('getCompletedItemsAttributesData');
            //     params = [];
            //     params = pmlistItemId.split(',');
            //     for (let i = 0; i < params.length; i++)
            //         query += (i > 0) ? ", :" + i : ":" + i;
            //     query += ") ORDER BY vpr.PM_TMPLT_ATTR_ID"
            //     oraUtil.execute(query, params, function (err, result) {
            //         if (err) {
            //             err = new error("500", "Internal Server Error", "Error retriving PMLists");
            //             logger.debug("Error in retriving PMLists: " + err);
            //             responseArr.push(err);
            //             output.Error = responseArr;
            //             callback(err);
            //         }
            //         else {
            //             console.log('result',result)
            //             let pmListItemData = [];
            //             for (var i = 0; i < result.length; i++) {
            //                 pmListItemData.push(result[i]);
            //             }
            //             output['attributeData'] = pmListItemData;
            //             callback();
            //         }
            //     });
            // },

        // (callback)=>{
        //     if(pmtype!=='HVAC'){
        //     console.log('###################')
        //     let date=Date.now();
        //     let timenow=moment(new Date(date)).format('YYYY-MM-DD');
        //     moment.suppressDeprecationWarnings=true;
        //         elgo={
        //         "ELogInput": {
        //             "oprtnType": "I",
        //             "shift": "Day",
        //             "sendemail": false,
        //             "privacyflag": "Public",
        //             "oncall": "No",
        //             "red_flag": "No",
        //             "contenttext": "GENERATOR PM PM completed",
        //             "files": [],
        //             "elogtype": "CELL_SITE",
        //             "login_id": "vp0juhuang01",
        //             "universalid":output['listItems'][0]['PM_ITEM_UNID'],
        //             "unvalue": output['listItems'][0]['PM_LOCATION_NAME'],
        //             "meta_createdname": "Vendr",
        //             "recorded_on":timenow,
        //             "subtype": "VENDORPM",
        //             "subtypename": "WORKORDER",
        //             "subtypeid": "PO : NSCA662301, Line : 10, Schedule : 1",
        //             "fromsystem": "IOPLite",
        //             "subject": "",
        //             "element": "",
        //             "emailid": "",
        //             "worktype": "Vendor",
        //             "vendor": "2092-Electronics Environment - EEC"
        //         }
                
        //     }
        //     var url=config.iopServiceUrl+`/elog`
                    
        //         var args = {
        //             data: elgo,
        //             parameters: {},
                   
        //         };
        //         logger.info("## VP ## => URL :", url);
        //         restClient.post(url, args, function (data, response) {
        //             logger.info("## VP ## => Data inserted :");
        //             output['submitelog'] = data;
        //             callback();
        //         }, function (err) {
        //             logger.info("## VP ## => Something went wrong while inserting the data ");
        //             let err1 = new error("500", "Internal server error", "Internal server error occured while inserting the data");
        //             responseArr.push(err1);
        //             output.errors = responseArr;
        //             callback(err1);
        //         });
        //     }
        //     else{
        //         output['submitelog'] = '';
        //         callback();
        //     }
        // },
        (callback)=>{
            console.log('@@@@@')
            if(pmtype=='HVAC'){
                pmlist=
                {
                           "PM_LIST_NAME":pmlistname,
                           PM_LIST_ID:output['listItems'][0]['PM_LIST_ID'],
                           "FREQUENCY": null,
                           "EXPENSE_PROJ_ID": null,
                           "COST_CENTER": "8600",
                           "PO_BU": "NTSCA",
                           "MANAGER_ID": null,
                           "PO_ENTERED_DATE": null,
                           "PO_EMAIL_DISTRO": null,
                           "BUYER": null,
                           "PRODUCT_CD": "200",
                           "VENDOR_ID": vendor_id,
                           "VENDOR_NAME": vendorname,
                           "PM_TYPE_ID": null,
                           "PM_LIST_STATUS": output['listItems'][0]['PM_ITEM_STATUS'],
                           "PO_STATUS": null,
                           "PO_NUM": null,
                           "PS_ITEM_ID": null,
                           "MMID":null, 
                           "PM_LIST_STATUS_1": null,
                           "CREATER": null,
                           "CREATED_DATE": moment(),
                           "PS_POLL_IND": null,
                           "PM_LIST_STATUS_2": null,
                           "APPLY_PM_VENDOR":null,
                           "NOTIFY_POTEAM":null,
                           "BUYER_ID": null,
                           "EMP_ID": null,
                           "PM_ATTACHMENTS_ID": null,
                           "PM_FILE_NAME": null,
                           "PM_FILE_CATEGORY": null,
                           "PM_FILE_TYPE": null,
                           "ASSOCIATED_TYPE_ID": null,
                           "VENDOR_EMAIL": null,
                           "IS_COMPLETED": null,
                           "IS_VENDOR_REQUESTED": null,
                           "PM_GROUP": "PM",
                           "BUYER_EMAIL": null,
                           "MANAGER_EMAIL": null
                   }
                output['listItems'][0]['PM_ITEM_COMPLETED_DATE']=output.towerAttributeData.length > 0 && output.towerAttributeData[0].PM_ITEM_COMPLETED_DATE ? moment(output.towerAttributeData[0].PM_ITEM_COMPLETED_DATE.split(' ')[0]).format('YYYY-MM-DD'):'';

                hvacInspItemsInput={
                    "attributeData": (output.towerAttributeData.length>0)?output.towerAttributeData:output.attributeData,
                    "submarketUnidData": output.submarketUnidData,
                    "sitesInfo": output.sitesInfo,
                    "pmListData":(output['pmLists'][0])?output['pmLists'][0]:pmlist,
                    "pmItemInfo":output['listItems'][0],
                    "erpFlag": output.erpFlag
                   
                }
                
            }
            else{
                pmlist=
                 {
                            "PM_LIST_NAME":pmlistname,
                            PM_LIST_ID:output['listItems'][0]['PM_LIST_ID'],
                            "FREQUENCY": null,
                            "EXPENSE_PROJ_ID": null,
                            "COST_CENTER": "8600",
                            "PO_BU": "NTSCA",
                            "MANAGER_ID": null,
                            "PO_ENTERED_DATE": null,
                            "PO_EMAIL_DISTRO": null,
                            "BUYER": null,
                            "PRODUCT_CD": "200",
                            "VENDOR_ID": vendor_id,
                            "VENDOR_NAME": vendorname,
                            "PM_TYPE_ID": null,
                            "PM_LIST_STATUS": output['listItems'][0]['PM_ITEM_STATUS'],
                            "PO_STATUS": null,
                            "PO_NUM": null,
                            "PS_ITEM_ID": null,
                            "MMID":null, 
                            "PM_LIST_STATUS_1": null,
                            "CREATER": null,
                            "CREATED_DATE": moment(),
                            "PS_POLL_IND": null,
                            "PM_LIST_STATUS_2": null,
                            "APPLY_PM_VENDOR":null,
                            "NOTIFY_POTEAM":null,
                            "BUYER_ID": null,
                            "EMP_ID": null,
                            "PM_ATTACHMENTS_ID": null,
                            "PM_FILE_NAME": null,
                            "PM_FILE_CATEGORY": null,
                            "PM_FILE_TYPE": null,
                            "ASSOCIATED_TYPE_ID": null,
                            "VENDOR_EMAIL": null,
                            "IS_COMPLETED": null,
                            "IS_VENDOR_REQUESTED": null,
                            "PM_GROUP": "PM",
                            "BUYER_EMAIL": null,
                            "MANAGER_EMAIL": null
                    }
                output['listItems'][0]['PM_ITEM_COMPLETED_DATE']=output.attributeData.find(ca => ca.PM_TMPLT_ATTR_NAME == "PM_DATE").PM_TMPLT_ATTR_NEW_VALUE? output.attributeData.find(ca => ca.PM_TMPLT_ATTR_NAME == "PM_DATE").PM_TMPLT_ATTR_NEW_VALUE.split('')[0] : '',
            genInspItemsInput={
                "pmListData": (output['pmLists'][0])?output['pmLists'][0]:pmlist,
                "pmItemInfo":output['listItems'][0],
                "attributeData": output.attributeData,
                "sitesInfo": output.sitesInfo,
                "erpFlag": output.erpFlag
                      }}

            let inspectionData=(pmtype=='HVAC')?hvacInspItemsInput:genInspItemsInput;
           
            let query = `select PM_LIST_ID, PM_LIST_ITEM_ID,PM_ATTACHMENTS_ID, PM_FILE_CATEGORY, PM_FILE_NAME, PM_FILE_TYPE from VENDORPM_ATTACHMENTS 
            where PM_FILE_NAME like '%pm_compressed%' and pm_list_item_id = :pmListItemId`;
            params = { pmListItemId: inspectionData.pmItemInfo.PM_LIST_ITEM_ID_PS || inspectionData.pmItemInfo.PM_LIST_ITEM_ID };
            let self = this;
            oraUtil.execute(query, params, function (err, result1) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error retriving PMListItem attachments data");
                    logger.debug("Error in retriving PMListItem attachments data: " + err);
                    responseArr.push(err);
                    output.Error = responseArr;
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
                    logger.info("Getting all PM List Item Attachments Data:" + attachmentsData);

                    inspectionData.attachmentList = attachmentsData;
                    requestType=pmtype
                    console.log(requestType)
                    console.log('inspectionData',inspectionData)

                    tower.uploadInspectionPDFToVP(inspectionData, requestType, output, function (data, err) {
                        
                        if(err) callback(err) 
                        else{
                            output['pdfDate']=data;
                            callback();
                        }
                    })
                }
        })
    }
            
        ], function (err, result) {
            if (err) {
                let Err = new error('500', 'Internal sever error', err);
                logger.error(Err);
                responseArr.push(err);
                output.error = responseArr;
                if(flag===1){
                    res.status(400).json(err)
                }else{
                cb(output,err)
                }
            } else {
               if(flag===1){
                res.status(200).json(output)
                }else{
                    cb(output,null);
                }
            }
        })   
    },

};
