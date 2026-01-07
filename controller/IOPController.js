var queryFactory = require('../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb = require('oracledb');
var createPMList = require('../model/PmList')
var commonController = require('../controller/CommonController');
var cronController = require('../controller/cron')
var XlsxPopulate = require('xlsx-populate');
var fs = require('file-system')
var pmListForManager = require('../model/IOPModel');
let pmListNamesArray = [];


setTimeout(function () {
    oraUtil.execute(queryFactory.fetchQuery('getPMRefTableData'), {}, function (err, result) {
        if (err) {
            logger.debug(" No poRefPoTypeData info found ");
            let err = new error('500', 'Internal Server Error', "Server has not returned PMReference field values");
            logger.debug('Error getting Gloabl PORefData', err)
        }
        else {
            let pmRefList = [];
            for (let i = 0; i < result.length; i++) {
                pmRefList.push(result[i]);
            }
            pmPOTypeRefData = pmRefList
            logger.debug("Getting all PM Reference Values:" + pmRefList.length + 'items');
        }
    });
}, 3000);

setTimeout(function(){
    oraUtil.execute(queryFactory.fetchQuery('getConfigRefData'), {}, function (err, result) {
        if (err) {
            logger.debug(" No ConfigRefData info found ");
            let err = new error('500', 'Internal Server Error', "Server has not returned ConfigRefData values");
            logger.debug('Error getting Global ConfigRefData', err)
        }
        else {
            let configList = [];
            for (let i = 0; i < result.length; i++) {
                configList.push(result[i]);
            }
            configRefDataList = configList
            let iop = configRefDataList.find(e=> e.ATTRIBUTE_CATEGORY == 'OPS_TO_IOP')
            routeToIop = iop?.ATTRIBUTE_VALUE || 'N';
            let banner_create = configRefDataList.find(e=> e.ATTRIBUTE_NAME == 'IOP_BANNER_CREATE_SCREENS')
            iopBannerScreens = banner_create?.ATTRIBUTE_VALUE || '';
            logger.debug("Getting all configRefDataList Values:" + configList.length + 'items');
        }
    });
}, 3000)
function addDate (date, holidays){
    //if saturday, become monday
    if (moment(date).day() == 6) {
        date = moment(date).add(2, 'd');
    }
    //if sunday, become monday
    if (moment(date).day() == 0 || moment(date).day() == 7) {
        date = moment(date).add(1, 'd');
    }
    //if still a fast holiday loop continously and increment until date is not a holiday.
    while (true) {
        if (holidays && holidays.length >= 0 && holidays.includes(moment(date).format("DD/MM/YYYY")) || [0,6].includes(moment(date).day())) {
            date = moment(date).add(1, 'd');
        }
        if (holidays && holidays.length >= 0 && !holidays.includes(moment(date).format("DD/MM/YYYY")) && !([0,6].includes(moment(date).day()))) {            
            break;
        } 
    }
    return moment(date).format("DD/MM/YYYY")
}
module.exports = {
    getPMListItems: function (req, res, next) {
        logger.info("Getting all PM List Items of pmList");
        var query = queryFactory.fetchQuery('getAllPMListItemsWithLastCompletedDate');
        var responseArr = new Array();
        let itemIds = req.query.pmListIds;
        let unid = req.query.unid || null;
        let getDataFromPs = req.query.getDataFromPS;
        let getCompletedSites = req.query.getCompletedSites || null;
        let feId = req.query.feId || null;
        var output = {};
        var params = {};

        let tempIOPDataQuery = query;

        if (_.isEmpty(itemIds) || itemIds == 'undefined' || itemIds == 'null') {
            var err = new error("400", "Bad Request", "Required param PM List ItemId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(getDataFromPs) || getDataFromPs == 'undefined' || getDataFromPs == 'null') {
            var err = new error("400", "Bad Request", "Required param getDataFromPs cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        } else {
            getDataFromPs = (getDataFromPs === 'true');
        }

        getCompletedSites && getCompletedSites == 'true' ? getCompletedSites = true : getCompletedSites = false

        if (getDataFromPs) {
            query = queryFactory.fetchQuery('getAllPMListItemsFromPS');
            if (unid) {
                query = queryFactory.fetchQuery('getAllPMListItemsFromPSbyUnid')
                itemIds = unid
            }
        }

        itemIds = itemIds.split(',');
        params = itemIds;
        for (let i = 0; i < itemIds.length; i++) {
            query += (i > 0) ? ", :" + i : ":" + i;
            tempIOPDataQuery += (i > 0) ? ", :" + i : ":" + i;
        }
        query += ")";
        tempIOPDataQuery += ')'

        if (!getDataFromPs) {
            query += `) a left outer join 
                    (SELECT PS_LOCATION_ID,PM_LOCATION_UNID, PO_ITEM_ID, 
                    count(*),max(TO_TIMESTAMP(SUBSTR(PM_ITEM_COMPLETED_DATE,0,INSTR(PM_ITEM_COMPLETED_DATE, ' ')-1))) as LAST_COMPLETED_DATE FROM vendorpm_list_item_iop WHERE PM_ITEM_COMPLETED_DATE IS NOT NULL and 
                    pm_item_status in ('COMPLETED','RESUBMITTED','ACCEPTED','RECEIVED','INVOICED','CLOSED') AND
                    pm_list_id IN (SELECT pm_list_id FROM vendorpm_list WHERE 
                    po_num IS NOT NULL and created_date >= (SYSTIMESTAMP+1 - INTERVAL '1' YEAR) ) 
                    GROUP BY PS_LOCATION_ID, PO_ITEM_ID,PM_LOCATION_UNID) b
                    on (a.PM_LOCATION_UNID=b.PM_LOCATION_UNID and a.PS_LOCATION_ID=b.PS_LOCATION_ID and a.PO_ITEM_ID=b.PO_ITEM_ID)`
        }
        if (feId && getDataFromPs) {
            query += ` and vpi.FIELDENGINEER_ID='${feId}'`
        }
        if (getCompletedSites) {
            unid ? query += ` and vps.pm_item_status not in ('PENDING','PENDING_DRAFT','CANCELLED') AND vp.pm_list_year >= extract(year from add_months(sysdate, -12)) ` : query += ` and vpi.pm_item_status in ('COMPLETED','RESUBMITTED')`;
        }
        params = itemIds;
        let pmListItems = [];
        let pmListData = null;
        let sitesData = [];
        let pmListItemsMapper = {}

        async.series([
            (callback) => {
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMListItems");
                        logger.info("Error in retriving PMListItems: " + err);
                        responseArr.push(err);
                        output.Error = responseArr;
                        callback(err)
                    }
                    else {
                        pmListItems = [];
                        for (var i = 0; i < result.length; i++) {
                            pmListItems.push(result[i]);
                            pmListItemsMapper[result[i]['PM_LOCATION_UNID']] = result[i];
                        }
                        callback()
                    }
                });
            },
            (callback) => {
                if (pmListItems.length == 0 && getDataFromPs && !unid) {
                    logger.info("In tempIOP query")
                    tempIOPDataQuery += `) a left outer join 
                    (SELECT PS_LOCATION_ID,PM_LOCATION_UNID, PO_ITEM_ID, 
                    count(*),max(TO_TIMESTAMP(SUBSTR(PM_ITEM_COMPLETED_DATE,0,INSTR(PM_ITEM_COMPLETED_DATE, ' ')-1))) as LAST_COMPLETED_DATE FROM 
                    vendorpm_list_item_iop WHERE PM_ITEM_COMPLETED_DATE IS NOT NULL and 
                    pm_item_status in ('COMPLETED','RESUBMITTED','ACCEPTED','RECEIVED','INVOICED','CLOSED') AND 
                    pm_list_id IN (SELECT pm_list_id FROM vendorpm_list WHERE 
                    po_num IS NOT NULL and created_date >= (SYSTIMESTAMP+1 - INTERVAL '1' YEAR) ) 
                    GROUP BY PS_LOCATION_ID, PO_ITEM_ID,PM_LOCATION_UNID) b
                    on (a.PM_LOCATION_UNID=b.PM_LOCATION_UNID and a.PS_LOCATION_ID=b.PS_LOCATION_ID and a.PO_ITEM_ID=b.PO_ITEM_ID)`;

                    oraUtil.execute(tempIOPDataQuery, params, function (err, result) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error retriving PMListItems");
                            logger.debug("Error in retriving PMListItems: " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            callback(err)
                        }
                        else {
                            pmListItems = [];
                            for (var i = 0; i < result.length; i++) {
                                pmListItems.push(result[i]);
                                pmListItemsMapper[result[i]['PM_LOCATION_UNID']] = result[i];
                            }
                            callback()
                        }
                    });
                } else {
                    callback();
                }
            },
            (callback) => {
                if (pmListItems.length == 0 || unid) {
                    callback()
                } else {
                    query = queryFactory.fetchQuery('getPMlistData').split('and')[0]
                    oraUtil.execute(query, { pmListId: pmListItems[0].PM_LIST_ID }, function (err, result) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error retriving PMLists");
                            logger.debug("Error in retriving PMLists: " + err);
                            responseArr.push(err);
                            output.Error = responseArr;
                            callback(err)
                        }
                        else {
                            pmListData = [];
                            for (var i = 0; i < result.length; i++) {
                                pmListData.push(result[i]);
                                if (result[0].PM_LIST_NAME.includes('GO95') && result[0].PO_NUM != null) {
                                    pmListItems = pmListItems.filter(i => i.INCLUDED_IN_PMLIST == 'Y')
                                }
                            }
                            callback()
                        }
                    });
                }
            },
            (callback) => {
                if (unid || pmListItems.length == 0) {
                    callback()
                } else {
                    let etype = pmPOTypeRefData.find(i => [i.CHILD_ITEM_ID, i.PO_ITEM_ID].includes(pmListData[0].PS_ITEM_ID))
                    if (etype) {
                        etype = etype.EQUIPMENT_TYPE
                        if (etype == 'HVAC') {
                            let url = config.opsTrackerService.url;
                            let args = {
                                parameters: {
                                    api_recordtype: 'custom_siteEquipment',
                                    etype, market: pmListData[0].MARKET, submarket: pmListData[0].SUB_MARKET, mgrid: pmListData[0].MANAGER_ID
                                },
                                headers: {
                                    "Accept": "application/json",
                                    "Authorization": config.app.authHeader,
                                    "Content-Type": "application/json"
                                }
                            };
                            if(config.replaceOPSAPITOIOP === 'Y'){
                                url= config.iopServiceUrl + `/sitenest/iop/api/opsinv/equipmentInfo/HVAC`
                                args.parameters = {
                                    area: pmListData[0].MARKET,
                                    region: pmListData[0].SUB_MARKET,
                                    mgr_id: pmListData[0].MANAGER_ID
                                }
                            }
                            restClient.get(url, args, function (data, response) {
                                logger.info("## IOP ## => Data Retrived :");
                                logger.debug(`## IOP ## => sites data retrieved`);
                                data.data?.listitems?.forEach(i => {
                                    if (pmListItemsMapper[i.meta_universalid] && i.equipmentinfo.length > 0) {
                                        pmListItemsMapper[i.meta_universalid] = {
                                            ...pmListItemsMapper[i.meta_universalid],
                                            "PM_EQUIPMENTS_COUNT": i.equipmentinfo.length,
                                            "EQUIPMENT_UNIT_SIZE": i.equipmentinfo.sort((a, b) => b.unit_size * 1 - a.unit_size * 1)[0]['unit_size'],
                                            "SITE_TYPE": i.site_type,
                                        }
                                    }
                                })

                                pmListItems = pmListItems.map((j, ind) => {

                                    if (pmListItemsMapper[j.PM_LOCATION_UNID]) {
                                        let i = pmListItemsMapper[j.PM_LOCATION_UNID]
                                        j = {
                                            ...j, "PM_EQUIPMENTS_COUNT": i.PM_EQUIPMENTS_COUNT,
                                            "EQUIPMENT_UNIT_SIZE": i.EQUIPMENT_UNIT_SIZE,
                                            "SITE_TYPE": i.SITE_TYPE,
                                        }
                                    }
                                    return j;
                                })
                                sitesData = data;
                                callback()
                            }, function (err) {
                                logger.debug("## IOP ## => Something went wrong while getting data for the mgrid ");
                                let err1 = new error("500", "Internal server error", "Internal server error occured while getting data for the mgrid from opstracker");
                                responseArr.push(err1);
                                output.Error = responseArr;
                                callback(err1)
                            });
                        } else {
                            callback();
                        }
                    } else {
                        callback()
                    }
                }
            },
        ], (err, result) => {
            if (err) {
                output.Error = responseArr;
                return res.status(err.status).json(output);
            } else {
                return res.status(200).json({ listItems: pmListItems });
            }
        });
    

    },

    createPMListByPORefNumber: function (req, res, next) {
        logger.debug(" Inserting Site/Switch List as PM List by POReference# :");
        let poReferenceName = req.params.poReferenceName;
        let createPmListType = req.query.requestType; // saveAsDraft || requestPO
        let isNewPMList = req.query.newPMList; // true || false
        let isPOAvailable = req.query.poAssigned; // true || false
        let isFEGroupedPMList = req.query.isFEGroupedPM;
        let output = {};
        let resArray = [];
        let erpFreezeDate = new Date(config.PMList.erpFreezeDate);
        let currentDate = new Date();
       
        if (_.isEmpty(poReferenceName) || poReferenceName == 'undefined' || poReferenceName == 'null') {
            var err = new error("400", "Bad Request", "Required param poReferenceName cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        if (_.isEmpty(createPmListType) || createPmListType == 'undefined' || createPmListType == 'null' || !['saveAsDraft', 'requestPO'].includes(createPmListType)) {
            var err = new error("400", "Bad Request", "Required query param createPmListType cannot be null/undefined");
            resArray = err;
            output.errors = resArray;
            return res.status(400).json(output);
        }

        if (_.isEmpty(isNewPMList) || isNewPMList == 'undefined' || isNewPMList == 'null' || !['true', 'false'].includes(isNewPMList)) {
            var err = new error("400", "Bad Request", "Required query param isNewPMList cannot be null/undefined/invalid values");
            resArray = err;
            output.errors = resArray;
            return res.status(400).json(output);
        }

        if (_.isEmpty(isPOAvailable) || isPOAvailable == 'undefined' || isPOAvailable == 'null' || !['true', 'false'].includes(isPOAvailable)) {
            var err = new error("400", "Bad Request", "Required query param isPOAssigned cannot be null/undefined/invalid values");
            resArray = err;
            output.errors = resArray;
            return res.status(400).json(output);
        }

        if (_.isEmpty(isFEGroupedPMList) || isFEGroupedPMList == 'undefined' || isFEGroupedPMList == 'null' || !['true', 'false'].includes(isFEGroupedPMList)) {
            var err = new error("400", "Bad Request", "Required query param isPOAssigned cannot be null/undefined/invalid values");
            resArray = err;
            output.errors = resArray;
            return res.status(400).json(output);
        }

        ((isNewPMList.toLowerCase()) == 'true') ? isNewPMList = true : isNewPMList = false;
        ((isPOAvailable.toLowerCase()) == 'true') ? isPOAvailable = true : isPOAvailable = false;
        ((isFEGroupedPMList.toLowerCase()) == 'true') ? isFEGroupedPMList = true : isFEGroupedPMList = false;

        let status = 'DRAFT';
        poReferenceName = poReferenceName + '';
        let nameArray = poReferenceName.split('');

        nameArray = nameArray.map(i => {
            if (i.charCodeAt() == 45 || i.charCodeAt() == 95 || (i.charCodeAt() > 96 && i.charCodeAt() < 123) || (i.charCodeAt() > 64 && i.charCodeAt() < 91) || (i.charCodeAt() > 47 && i.charCodeAt() < 58) || (i.charCodeAt() > 47 && i.charCodeAt() < 58)) {
                return i
            } else {
                return '_'
            }
        }).join('')

        poReferenceName = nameArray;

        if (req.body && req.body.createList && req.body.createList.siteOrSwitchList && req.body.createList.siteOrSwitchList.length > 0) {
            /* req.body.createList.siteOrSwitchList = req.body.createList.siteOrSwitchList.sort((a, b) => {
                let comparison = 0;
                if (a.included_in_pmlist > b.included_in_pmlist) {
                    comparison = -1;
                } else if (a.included_in_pmlist < b.included_in_pmlist) {
                    comparison = 1;
                }
                return comparison;
            }) */
            req.body.createList.siteOrSwitchList = req.body.createList.siteOrSwitchList.filter(i => i.included_in_pmlist.toUpperCase() == 'Y')
        }
        if (req.body && req.body.createList && req.body.createList.pmList && req.body.createList.pmList.pm_list_status) {
            let createReqStatus = req.body.createList.pmList.pm_list_status;
            if (createReqStatus.toUpperCase() == 'REQUESTED') {
                status = 'REQUESTED';
            }
        }

        let currentYearVal = '';
        let dueDateYearVal = '';
        let isGO95Site = false;

        if (isNewPMList) {
            currentYearVal = new Date().getUTCFullYear() + '';
            dueDateYearVal = req.body.createList.siteOrSwitchList[0]['pm_item_due_date'] ? req.body.createList.siteOrSwitchList[0]['pm_item_due_date'].split('/')[2] : currentYearVal;
            // go95 dynamic pmListnames compatibility
            isGO95Site = req.body.createList.pmList.pm_type == 'GO95';
            //pm list year setting logic
            req.body.createList.pmList.pm_list_year = dueDateYearVal + '';

            if (req.body.createList.pmList.is_vendor_requested && req.body.createList.pmList.is_vendor_requested == 'Y') {
                req.body.createList.pmList.pm_list_year = currentYearVal;
            }
        }

        if ((poReferenceName.length > 28 ||
            (
                (poReferenceName.indexOf(currentYearVal) == -1 || poReferenceName.substr(poReferenceName.length - 4, poReferenceName.length) != currentYearVal) &&
                (poReferenceName.indexOf(dueDateYearVal) == -1 || poReferenceName.substr(poReferenceName.length - 4, poReferenceName.length) != dueDateYearVal) &&
                !isGO95Site
            )
        ) && isNewPMList) {
            var err = new error("400", "Bad Request", "PMListName with current year at the end should be less than 28 chars");
            resArray = err;
            output.errors = resArray;
            res.status(500).json(output)
        } else {
            poReferenceName = poReferenceName.toUpperCase()
            let query = queryFactory.fetchQuery('getPMListNames');
            let countRefName = queryFactory.fetchQuery('countRefName');
            var self = this;
                oraUtil.execute(countRefName, {}, function (err, countNames) {
                oraUtil.execute(query, {}, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMLists Names");
                        logger.info("Error in retriving PMList Names: " + err);
                        resArray.push(err);
                        output.errors = resArray;
                        res.status(500).json(err);
                    }
                    else {
                        if (isNewPMList) {
                            let vendor_mdgid = req.body && req.body.createList && req.body.createList.pmList.vendor_mdgid
                            if (_.isEmpty(vendor_mdgid) || vendor_mdgid == 'undefined' || vendor_mdgid == 'null') {
                                var err = new error(400, "Bad Request", "Vendor Account number is required");
                                output.errors = [err];
                                return res.status(400).json(output);
                            }
                            let sitesWithoutduedate =  req.body.createList.siteOrSwitchList.filter(site => !site.pm_item_due_date ||  !moment(site.pm_item_due_date ,'DD/MM/YYYY').isValid())
                            logger.info("sitesWithoutduedate"+JSON.stringify(sitesWithoutduedate))
                            if (sitesWithoutduedate.length > 0) {
                                let err = new error(400, "Bad Request", "Due date is required");
                                output.errors = [err];
                                return res.status(400).json(output);
                            }
                            pmListNamesArray = []
                            for (var i = 0; i < result.length; i++) {
                                pmListNamesArray.push(result[i].PM_LIST_NAME);
                            }
                            logger.debug("Getting all PM List years:" + pmListNamesArray.length);

                            if (isNewPMList) {
                                req.body.createList.siteOrSwitchList = req.body.createList.siteOrSwitchList.map(i => {
                                    return { ...i, companyCode: i.company_code }
                                })
                            }
                            if (createPmListType == 'saveAsDraft') {
                                if (isNewPMList) {
                                    if (!isFEGroupedPMList) {
                                        return self.savePMList(req.body, poReferenceName, false, status, res); // false => requestPO value
                                    } else {
                                        return self.savePMListByFE(req.body, poReferenceName, false, status, res);
                                    }
                                } else {
                                    if (!isPOAvailable) {
                                        if (isFEGroupedPMList) {
                                            status = "REQUESTED";
                                            return self.deleteAndCreatePMlists(req.body, poReferenceName, false, status, res); // true => requestPO value
                                        } else {

                                            return self.updatePMList(req.body, false, isPOAvailable, res);
                                        }
                                    }
                                }
                            } else {
                                if (createPmListType == 'requestPO') {
                                    status = 'IN PROGRESS';
                                    if (isNewPMList) {
                                        if (config.PMList.erpesajob == 'No' && currentDate.getTime() >= erpFreezeDate.getTime() ) {
                                            var err = new error(400, "Bad Request", iopBannerScreens);
                                            logger.info("Create list failed because ESA Freeze Date");
                                            output.errors = [err];
                                            return res.status(400).json(output)
                                        }
                                        if (!isFEGroupedPMList) {
                                            return self.savePMList(req.body, poReferenceName, true, status, res); // true => requestPO value
                                        } else {
                                            return self.savePMListByFE(req.body, poReferenceName, true, status, res);
                                        }
                                    } else {
                                        if (isFEGroupedPMList) {
                                            return self.deleteAndCreatePMlists(req.body, poReferenceName, true, status, res); // true => requestPO value
                                        } else {
                                            return self.updatePMList(req.body, true, isPOAvailable, res);
                                        }
                                    }
                                }
                            }
                            
                        }
                        else {
                            pmListNamesArray = []
                            for (var i = 0; i < result.length; i++) {
                                pmListNamesArray.push(result[i].PM_LIST_NAME);
                            }
                            logger.debug("Getting all PM List years:" + pmListNamesArray.length);

                            if (createPmListType == 'saveAsDraft') {
                                if (isNewPMList) {
                                    if (!isFEGroupedPMList) {
                                        return self.savePMList(req.body, poReferenceName, false, status, res); // false => requestPO value
                                    } else {
                                        return self.savePMListByFE(req.body, poReferenceName, false, status, res);
                                    }
                                } else {
                                    if (!isPOAvailable) {
                                        if (isFEGroupedPMList) {
                                            status = "REQUESTED";
                                            return self.deleteAndCreatePMlists(req.body, poReferenceName, false, status, res); // true => requestPO value
                                        } else {

                                            return self.updatePMList(req.body, false, isPOAvailable, res);
                                        }
                                    }
                                }
                            } else {
                                if (createPmListType == 'requestPO') {
                                    status = 'IN PROGRESS'
                                    if (isNewPMList) {
                                        if (!isFEGroupedPMList) {
                                            return self.savePMList(req.body, poReferenceName, true, status, res); // true => requestPO value
                                        } else {
                                            return self.savePMListByFE(req.body, poReferenceName, true, status, res);
                                        }
                                    } else {
                                        if (isFEGroupedPMList) {
                                            return self.deleteAndCreatePMlists(req.body, poReferenceName, true, status, res); // true => requestPO value
                                        } else {
                                            return self.updatePMList(req.body, true, isPOAvailable, res);
                                        }
                                    }
                                }
                            }
                        }
                    }
                }, { maxRows: countNames[0].COUNT });
            });

        }
    },
    deleteAndCreatePMlists: function (data, poReferenceName, requestPO, status, res) {
        let output = {};
        let responseArr = new Array();
        let pmListId = data.pmList[0].pm_list_id || null;
        let self = this;

        if (!pmListId) {
            var err = new error("400", "Bad Request", "Required query param PMListId cannot be null/undefined/invalid values");
            resArray = err;
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let erpFreezeDate = new Date(config.PMList.erpFreezeDate);
        let currentDate = new Date();
        if(config.PMList.erpesajob == 'No' && currentDate.getTime() >= erpFreezeDate.getTime() ) {
            var err = new error(400, "Bad Request", iopBannerScreens);
            logger.info("Rejecting update because of ESA Freeze Date");
            resArray = err;
            output.errors = resArray;
            return res.status(400).json(output); 
        }
        async.series([(callback) => {
            logger.info("Getting all PM List Data");
            let query = queryFactory.fetchQuery('getPMlistData');
            let params = { pmListId };

            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    logger.debug(" No po bussiness info found ");
                    let err = new error('500', 'Internal Server Error', "Server has not returned PMListId values");
                    responseArr.push(err);
                    output.errors = responseArr;
                    callback(err);
                }
                else {
                    if (result.length == 1) {
                        output['pmList'] = null;
                        for (var i = 0; i < result.length; i++) {
                            output['pmList'] = result[i];
                            poReferenceName = result[i].PM_LIST_NAME
                        }
                        logger.debug("Getting all PMListid Values:" + result.length + 'items');
                        callback();
                    } else {
                        let err = new error('500', 'Internal Server Error', "Server has returned invalid PMList values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                }
            });
        },
        (callback) => {
            logger.info("Getting all PM List Data");
            let query = queryFactory.fetchQuery('getAllPMListItems');
            let params = [pmListId];
            query += ':0)'

            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    logger.debug(" No po bussiness info found ");
                    let err = new error('500', 'Internal Server Error', "Server has not returned PMListItems values");
                    responseArr.push(err);
                    output.errors = responseArr;
                    callback(err);
                }
                else {
                    output['pmListItems'] = [];
                    for (var i = 0; i < result.length; i++) {
                        output['pmListItems'].push(result[i]);
                    }
                    logger.debug("Getting all PMList Item Values:" + result.length + 'items');
                    callback();
                }
            });
        },
        (callback) => {
            let url = config.opsTrackerService.url;
            let args = {
                parameters: {
                    api_recordtype: "c2userparms",
                    api_size: 0,
                    api_fields: 'userid,fname,lname,title,contact,empid,email,alt_phone,area,region,market,managerid,enterprise_id',
                    'api_orderby': 'fname',
                    'api_where_1[key]': 'area',
                    'api_where_1[operator]': 'equals',
                    'api_where_1[value]': output['pmList']['MARKET'],
                    'api_where_2[condition]': 'and',
                    'api_where_2[key]': 'region',
                    'api_where_2[operator]': 'equals',
                    'api_where_2[value]': output['pmList']['SUB_MARKET'],
                    'api_where_3[condition]': 'and',
                    'api_where_3[key]': 'isdisabled',
                    'api_where_3[operator]': 'equals',
                    'api_where_3[value]': '0'
                },
                headers: {
                    "Accept": "application/json",
                    "Authorization": config.app.authHeader,
                    "Content-Type": "application/json"
                }
            };
            if(config.replaceOPSAPITOIOP === 'Y'){
                url= config.iopServiceUrl + `/contact/users?market=${output['pmList']['MARKET']}&submarket=${output['pmList']['SUB_MARKET']}`
                args.parameters = {}
            }
            logger.info("url: "+ url)
            restClient.get(url, args, function (data, response) {
                let managerId = output['pmList']['MANAGER_ID'].toUpperCase();
                if (data && data.data && data.data.listitems && data.data.listitems.length >= 0) {
                    output['feandMgrs'] = JSON.parse(JSON.stringify(data.data.listitems));
                    output['feandMgrs'] = output['feandMgrs'].filter(user => {
                        user.userid = user.userid.toLowerCase()
                        user.managerid = user.managerid.toLowerCase()
                        return ((user.managerid.toUpperCase() == managerId) || (user.userid.toUpperCase() == managerId))
                    });
                    if (output['feandMgrs'].length > 0) {
                        let femapper = {}
                        output['feandMgrs'].forEach(i => {
                            femapper[i.userid] = i
                        })
                        output['feandMgrs'] = femapper;
                        callback()
                    } else {
                        output['feandMgrs'] = JSON.parse(JSON.stringify(data.data.listitems));
                        logger.debug(" No data found for FE&Mgrs ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned buyer field values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }

                } else {
                    logger.debug(" No data found for vendors ");
                    let err = new error('500', 'Internal Server Error', "Server has not returned buyer field values");
                    responseArr.push(err);
                    output.errors = responseArr;
                    callback(err);
                }
            }, function (err) {
                let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the FE&Managers");
                responseArr.push(err1);
                output.errors = responseArr;
                res.status(500).json(output);
            });
        },
        (callback) => {
            logger.info("Getting all PM List Attachments Data");
            let query = queryFactory.fetchQuery('getAttachments');
            let params = { pmListId: '|^' + pmListId + '|^', category: 'IOP' };

            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    logger.debug(" No pmList attachment info found ");
                    let err = new error('500', 'Internal Server Error', "Server has not returned PMList Attachment values");
                    responseArr.push(err);
                    output.errors = responseArr;
                    callback(err);
                }
                else {
                    output['pmListAttachment'] = [];
                    for (var i = 0; i < result.length; i++) {
                        delete result[i]['PM_FILE_DATE']
                        output['pmListAttachment'].push(result[i]);
                    }
                    logger.debug("Getting all pmListAttachment Values:" + result.length + 'items');
                    callback();
                }
            });
        },
        (callback) => {
            logger.info("Creating newPMlist mapping");
            try {
                let pmTypeVal = pmPOTypeRefData.find(i => i.PO_ITEM_ID == output['pmList']['PS_ITEM_ID'])

                let pmList = {
                    "pm_list_year": output['pmList']['PM_LIST_YEAR'],
                    "pm_type": pmTypeVal ? pmTypeVal.PM_TYPE_NAME : null,
                    "frequency": output['pmList']['FREQUENCY'],
                    "market": output['pmList']['MARKET'],
                    "sub_market": output['pmList']['SUB_MARKET'],
                    "pm_group": pmTypeVal.PO_GROUP ? pmTypeVal.PO_GROUP : output['pmList']['PM_GROUP'],
                    "manager": output['pmList']['MANAGER'],
                    "manager_id": output['pmList']['MANAGER_ID'],
                    "location_type": "SITE",
                    "ps_item_id": output['pmList']['PS_ITEM_ID'],
                    "buyer": output['pmList']['BUYER'],
                    "buyer_id": output['pmList']['BUYER_ID'],
                    "emp_id": output['pmList']['EMP_ID'],
                    "creator": output['pmList']['CREATER'],
                    "approver": null,
                    "vendor_id": output['pmList']['VENDOR_ID'],
                    "vendor_name": output['pmList']['VENDOR_NAME'],
                    "vendor_psid": output['pmList']['VENDOR_PSID'],
                    "po_bu": output['pmList']['PO_BU'],
                    "cost_center": output['pmList']['COST_CENTER'],
                    "product_cd": output['pmList']['PRODUCT_CD'],
                    "expense_proj_id": output['pmList']['EXPENSE_PROJ_ID'],
                    "wbs_element": data.pmList.length > 0 && data.pmList[0].wbs_element || output['pmList']['WBS_ELEMENT'],
                    "enterprise_id": output['pmList']['ENTERPRISE_ID'],
                    "createdBy_EID": output['pmList']['CREATEDBY_EID'],
                    "modifiedBy_EID": output['pmList']['MODIFIEDBY_EID'],
                    "mmid": output['pmList']['MMID'],
                    "po_email_distro": output['pmList']['PO_EMAIL_DISTRO'],
                    "po_num": null,
                    "pm_list_status": output['pmList']['PM_LIST_STATUS'],
                    "ps_poll_ind": output['pmList']['PS_POLL_IND'],
                    "po_entered_date": null,
                    "apply_pm_vendor": output['pmList']['APPLY_PM_VENDOR'],
                    "is_list_completed": output['pmList']['IS_COMPLETED'],
                    "is_vendor_requested": output['pmList']['IS_VENDOR_REQUESTED'],
                    "buyer_email": output['pmList']['BUYER_EMAIL'],
                    "vendor_email": output['pmList']['VENDOR_EMAIL'],
                    "manager_email": output['pmList']['MANAGER_EMAIL'],
                    "creator_email": output['pmList']['CREATOR_EMAIL'],
                    "vendor_mdgid": output['pmList']['VENDOR_MDGID'],
                    "pm_company_code": output['pmList']['PM_COMPANY_CODE'],
                    "is_created_by_fe": output['pmList']['IS_CREATED_BY_FE'],
                    "associated_type_id": []
                }

                let siteOrSwitchList = []
                let priorityMapper = {
                    'LOW': '3', 'MEDIUM': '2', 'HIGH': '1'
                }
                //add holiday logic
                let holidays = data.pmList[0]?.holidays?.split(',') || []
  
                output['pmListItems'].forEach(i => {
                    let siteMap = {
                        "name": i.PM_LOCATION_NAME,
                        "status": i.PM_LOCATION_STATUS,
                        "unid": i.PM_LOCATION_UNID,
                        "ps_loc_id": i.PS_LOCATION_ID,
                        "locus_id": i.LOCUS_ID,
                        "mdg_id": i.MDG_ID,
                        "mmid": i.MMID,
                        "enterprise_id":output['feandMgrs'][i.FIELDENGINEER_ID] ? output['feandMgrs'][i.FIELDENGINEER_ID]['enterprise_id'] : null,
                        "switch_name": i.SWITCH_NAME,
                        "location_manager": i.LOCATION_MANAGER,
                        "location_manager_id": i.LOCATION_MANAGER_ID,
                        "fe": i.FIELDENGINEER,
                        "fe_id": i.FIELDENGINEER_ID,
                        "emp_id": output['feandMgrs'][i.FIELDENGINEER_ID] ? output['feandMgrs'][i.FIELDENGINEER_ID]['empid'] : null,
                        "buyer_email": output['feandMgrs'][i.FIELDENGINEER_ID] ? output['feandMgrs'][i.FIELDENGINEER_ID]['email'] : null,
                        "manufacturer": i.PM_EQUIPMENT_MAKER,
                        "soa": i.PM_LOCATION_ONAIR_DATE ? moment(i.PM_LOCATION_ONAIR_DATE).format('DD/MM/YYYY') : null,
                        "pm_cost": i.PM_COST,
                        "pm_item_start_date": moment().format('DD/MM/YYYY'),
                        "pm_item_due_date": i.PM_ITEM_DUE_DATE && moment(i.PM_ITEM_DUE_DATE).isSameOrBefore(moment()) ? addDate(moment().add(30, 'd'), holidays) : moment(i.PM_ITEM_DUE_DATE).format('DD/MM/YYYY'),
                        "pm_item_status": null,
                        "default_pm_vendor_id": "",
                        "default_pm_vendor_name": "",
                        "site_priority": priorityMapper[i.LOCATION_PRIORITY] || null,
                        "equipment_status": i.EQUIPMENT_STATUS,
                        "site_callout_zone": i.PM_LOCATION_CALLOUTZONE,
                        "included_in_pmlist": i.INCLUDED_IN_PMLIST,
                        "po_item_id": i.PO_ITEM_ID,
                        "description": i.DESCRIPTION,
                        "total_cost": i.TOTAL_COST,
                        "scheduled_date": i.PM_ITEM_DUE_DATE && moment(i.PM_ITEM_DUE_DATE).isSameOrBefore(moment()) ? addDate(moment().add(30, 'd'), holidays) : moment(i.PM_ITEM_DUE_DATE).format('DD/MM/YYYY'),
                        "po_item_description": i.PO_ITEM_DESCRIPTION ? i.PO_ITEM_DESCRIPTION : null,
                        "equipmetUniqId": i.EQUIPMENT_UNID ? i.EQUIPMENT_UNID : null,
                        "fire_zone_sector": i.FIRE_ZONE_SECTOR ? i.FIRE_ZONE_SECTOR : null,
                        "inspection_type": i.INSPECTION_TYPE ? i.INSPECTION_TYPE : null,
                        "companyCode": i.COMPANY_CODE ? i.COMPANY_CODE : null,
                        "company_po_bu": output['pmList']['PO_BU']
                    }
                    siteOrSwitchList.push(siteMap)
                })
                output['createList'] = { pmList, siteOrSwitchList }
                callback()
            } catch (processError) {
                logger.debug(" Something went wrong while mapping data ");
                let err = new error('500', 'Internal Server Error', " Something went wrong while mapping data values");
                responseArr.push(err);
                output.errors = responseArr;
                callback(err)
            }
        }
        ], (err, result) => {
            if (err) {
                output.errors = responseArr;
                return res.status(err.status).json(output);
            } else {
                let updateObj = {
                    pmListId, attachments: output['pmListAttachment']
                }
                self.savePMListByFE({ 'createList': output['createList'] }, poReferenceName, requestPO, status, res, updateObj)

            }
        });

    },
    updatePMList: function (data, requestPO, poAssigned, res) {
        let output = {};
        let resArray = new Array();
        let query = queryFactory.fetchQuery('updatePmListAndItems');
        let is_vendor_requested = '';
        let poRefName = ''
        let isExpProjIdInvalid = false;
        let isPoBuInvalid = false;
        let pmlist_id_upd=[];
        let invaliPmListIds = []
        let queryIds = queryFactory.fetchQuery('getPmListIdsInMar');
        let self = this;
        let erpFreezeDate = new Date(config.PMList.erpFreezeDate);
        let currentDate = new Date();
        let source = data.source ? data.source : 'IOP'
       
        oraUtil.execute(queryIds, {}, function (err, result, outbinds, rowsAffected) {
            if (err) {
                logger.info("Error while getting getting PM List Id's in march 2023: " + err);
                err = new error("500", "Internal Server Error", "Error while getting PM List Id's after march");
                resArray.push(err);
                output.errors = resArray;
                return res.status(500).json(output);
            } else {
                logger.info(outbinds, rowsAffected, result)
                invaliPmListIds = result.length > 0 ? result.map(i => i.PM_LIST_ID) : [];

        if (data && data.updateList) {
            if (data.updateList.length == 0) {
                data.updateList = [{
                    "PM_LIST_ITEM_ID": null,
                    "PM_LIST_ID": null,
                    "PM_ITEM_DUE_DATE": null,
                    "PM_COST": null,
                    "INCLUDED_IN_PMLIST": null,
                    "LAST_UPDATED_BY": null,
                    "ACTION": null,
                    "PM_ITEM_STATUS": null,
                    "SCHEDULED_DATE": null,
                    "INSPECTION_TYPE": null,
                    "declinedComment": null
                }];
            }

            if (data && data.pmList) {
                if (data.pmList.length == 0) {
                    data.updateList.forEach(i=>{
                        !pmlist_id_upd.includes(i.PM_LIST_ID) && pmlist_id_upd.push(i.PM_LIST_ID)
                    })
                    data.pmList = [{
                        "ps_poll_ind": null,
                        "pm_list_status": null,
                        "po_status": null,
                        "po_num": null,
                        "pm_list_id": null,
                        "productCode": null,
                        "applyPMVendor": null,
                        "notify_poTeam": null,
                        "last_updated_by": null,
                        "buyer": null,
                        "buyer_id": null,
                        "emp_id": null,
                        "enterprise_id": null,
                        "modifiedBy_EID":null,
                        "is_vendor_requested": null,
                        "is_completed": null,
                        "po_bu": null,
                        "expProjId": null,
                        "wbs_element": null,
                        "po_email": null,
                        "poRefName": null,
                        "pm_item_due_date": null,
                        "scheduled_date": null,
                        "buyerEmail": null,
                        "vendor_email": null,
                        "holidays":null
                    }]
                } else {
                    data.pmList.forEach(i=>{
                        pmlist_id_upd.push(i.pm_list_id)
                    })
                    data.pmList.forEach(i => {
                        if (('expProjId' in i) && typeof i['expProjId'] == 'string' && (i['expProjId'].trim().length > 0)) {
                            // valid expProjId, do nothing
                        } else if ('expProjId' in i) {
                            isExpProjIdInvalid = true;
                        }
                        if (('po_bu' in i) && typeof i['po_bu'] == 'string' && (i['po_bu'].trim().length > 0)) {
                            // valid po_bu, do nothing
                        } else if ('po_bu' in i) {
                            isPoBuInvalid = true;
                        }
                    })
                    data.pmList[0].pm_item_due_date = null
                }
            }

            let multiPOBUList = data.pmList.find(item => ((item.po_bu && item.po_bu.length > 0 && item.po_bu.includes(','))));
            if(config.PMList.erpesajob == 'No' && currentDate.getTime() >= erpFreezeDate.getTime() ) {
                var err = new error(400, "Bad Request", iopBannerScreens);
                logger.info("Rejecting update because of ESA Freeze Date");
                resArray.push(err);
                output.errors = err;
                return res.status(400).json(output); 
            }else if (config.PMList.erpjob==='N' && isExpProjIdInvalid) {
                let err = new error("400", "Invalid input", "ExpenseProjId values should be valid");
                logger.info("ExpenseProjId Invalid list are passed");
                resArray.push(err);
                output.errors = err;
                res.status(400).json(output);    
         }
        else if((multiPOBUList && config.PMList.erpjob==='N') || (isPoBuInvalid &&config.PMList.erpjob==='N')){
            let err = new error("400", "Invalid input", "PO_BU values should be valid");
                logger.info("Mutiple PO_BU/Invalid PO_BU list are passed");
                resArray.push(err);
                output.errors = err;
                res.status(400).json(output); 
        }       
        else if(config.PMList.erpjob==='N' && invaliPmListIds.length > 0 &&  pmlist_id_upd.length > 0 && pmlist_id_upd.filter(id => invaliPmListIds.includes(id)).length > 0){
            let invalid = pmlist_id_upd.filter(id => invaliPmListIds.includes(id))
            err = new error(400, "Invalid Due Date", "The PO request has been rejected because of the due date. To limit purchase orders that convert during 1ERP conversion, 2023 purchase order requests should be submitted separately for due dates January 1 through February 28, 2023. A 2nd PO request must be submitted after February 6, 2023 1ERP system conversion, for sites remaining March through December 2023. ");
            logger.info("Due date of these pm list id's is after march 2023: " + invalid.toString());
            resArray.push(err);
            output.errors = err;
            res.status(400).json(output); 
            
        }
        else {
                is_vendor_requested = data.pmList[0].is_vendor_requested || 'N';
                poRefName = data.pmList[0].poRefName || null;
                let PM_LIST_ID = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.pm_list_id) };
                let PM_LIST_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.poRefName || null) };
                let PS_POLL_IND = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.ps_poll_ind) };
                let PM_LIST_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.pm_list_status) };
                let PO_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.po_status) };
                let PO_NUM = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.po_num) };
                let BUYER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.buyer) };
                let BUYER_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.buyer_id || null) };
                let EMP_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.emp_id || null) };
                let ENTERPRISE_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.enterprise_id || null) };
                let modifiedBy_EID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.modifiedBy_EID || null) };
                let HOLIDAYS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.holidays || null) };
                let PRODUCT_CODE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.productCode) };
                let NOTIFY_POTEAM = {
                    type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => {
                        if (requestPO) {
                            return 'Y'
                        } else {
                            return item.notify_poTeam
                        }
                    })
                }; //'Y'
                let APPLY_PM_VENDOR = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.applyPMVendor) };
                let LAST_UPDATED_BY_INLIST = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => item.last_updated_by) };
                let BUYER_EMAIL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => (item.buyerEmail && item.buyerEmail.length > 0) ? item.buyerEmail : null) };
                let EXPENSE_PROJ_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => (item.expProjId && item.expProjId.length > 0) ? item.expProjId : null) };
                let WBS_ELEMENT = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => (item.wbs_element && item.wbs_element.length > 0) ? item.wbs_element : null) };
                let PO_BU = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => (item.po_bu && item.po_bu.length > 0) ? item.po_bu : null) };
                let PO_EMAIL_DISTRO = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => (item.po_email && item.po_email.length > 0) ? item.po_email : null) };
                let PM_LIST_ITEM_DUE_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.pmList.map(item => (item.pm_item_due_date && item.pm_item_due_date.length > 0) ? item.pm_item_due_date : null) };

                let PM_LIST_ID_FORITEMS = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.PM_LIST_ID) };
                let PM_LIST_ITEM_ID = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.PM_LIST_ITEM_ID) };
                let PM_COST = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.PM_COST) };
                let PM_ITEM_ACTION = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.ACTION) };
                let PM_ITEM_DUE_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.PM_ITEM_DUE_DATE) };
                let INCLUDED_IN_PMLIST = {
                    type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => {
                        if (item.ACTION == 'DELETE') {
                            return 'N'
                        } else {
                            return item.INCLUDED_IN_PMLIST
                        }
                    })
                };
                let PM_ITEM_STATUS = {
                    type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => {
                        if (item.PM_ITEM_STATUS) {
                            return item.PM_ITEM_STATUS.indexOf('RECEIVE') > -1 ? 'ACCEPTED' : item.PM_ITEM_STATUS
                        } else {
                            return ''
                        }
                    })
                };
                let VERIZON_FEEDBACK = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.declinedComment || '') };
                let LAST_UPDATED_BY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.LAST_UPDATED_BY) };
                let PM_ITEM_SCHEDULED_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.SCHEDULED_DATE || null) };
                let INSPECTION_TYPE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: data.updateList.map(item => item.INSPECTION_TYPE || null) }

                let params = {
                    PM_LIST_ITEM_ID,
                    PM_LIST_ID_FORITEMS,
                    PM_COST,
                    PM_ITEM_ACTION,
                    PM_ITEM_DUE_DATE,
                    INCLUDED_IN_PMLIST,
                    PM_ITEM_STATUS,
                    VERIZON_FEEDBACK,
                    LAST_UPDATED_BY,
                    PM_ITEM_SCHEDULED_DATE,
                    INSPECTION_TYPE,
                    PM_LIST_ITEM_LENGTH: { dir: oracledb.BIND_IN, type: oracledb.NUMBER, val: data.updateList.length },

                    PM_LIST_ID,
                    PM_LIST_NAME,
                    PS_POLL_IND,
                    PM_LIST_STATUS,
                    PO_STATUS,
                    PO_NUM,
                    BUYER,
                    BUYER_ID,
                    EMP_ID,
                    ENTERPRISE_ID,
                    modifiedBy_EID,
                    PRODUCT_CODE,
                    NOTIFY_POTEAM,
                    APPLY_PM_VENDOR,
                    BUYER_EMAIL,
                    EXPENSE_PROJ_ID,
                    WBS_ELEMENT,
                    HOLIDAYS,
                    PO_BU,
                    PO_EMAIL_DISTRO,
                    PM_LIST_ITEM_DUE_DATE,
                    PM_LIST_LENGTH: { dir: oracledb.BIND_IN, type: oracledb.NUMBER, val: data.pmList.length },
                    LAST_UPDATED_BY_INLIST,

                    RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
                }

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    logger.info("Request processed for updating PMList")
                    if (err) {
                        logger.info("error processing request for updating PMList")
                        let errorList = (err + '').split('\n');
                        let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20003') || errorDetails.includes('ORA-20002')))
                        errorData ? (errorData = errorData.split(':')[2]) : errorData = errorList;
                        err = new error("400", "Something went wrong while updating data.", "" + errorData);
                        logger.debug("Error in inserting PM List: " + err);
                        resArray.push(err);
                        output.errors = err;
                        res.status(400).json(output);
                    }
                    else {
                        var listid={};
                        if (config.PMList.erpesajob && config.PMList.erpesajob != "Yes") {
                        res.status(200).json(outbinds);
                        }
                        if (is_vendor_requested == 'Y' && ['IN PROGRESS', 'DECLINED', 'CANCELLED'].includes(PM_LIST_STATUS.val[0].toUpperCase())) {
                            if (config.PMList.erpesajob && config.PMList.erpesajob === "Yes") {
                                res.status(200).json(outbinds);
                                }
                            let mailList = data.pmList[0].vendor_email?.split(';').filter(i => i.includes('@'));
                            let reqData = {};
                            let status = PM_LIST_STATUS.val[0].toUpperCase();
                            let buyer = BUYER.val[0]
                            reqData = { poRefName, status, buyer }
                            if(PM_LIST_STATUS.val[0].toUpperCase() === "IN PROGRESS"){
                                logger.info("successfully processed request for creating PMList")
                                listid['pmListIds'] = pmlist_id_upd;
                                listid['user'] = { "userId": BUYER_ID.val, "userType": "I" };
                                if (config.PMList.erpjob === "Y") {
                                    if (config.PMList.erpesajob === "Yes") {
                                        self.createS4PO(listid)
                                    }
                                    else self.createFuzePo(listid)
                                }
                            } else {
                                let buyer_id = BUYER_ID.val[0]
                                logger.info("successfully processed request for updating PMList")
                                if (source !== 'VP') {
                                    if (config.PMList?.erpesajob === "Yes") {
                                        self.updateS4Po(pmlist_id_upd, buyer_id);
                                    }
                                    else {
                                        self.updateFuzePo(pmlist_id_upd, buyer_id);
                                    }
                                }
                            }
                            commonController.sendStatusEmailNotification('bulkPOVendorNotifier', mailList, reqData, function (data, err) {
                                if (err) {
                                    logger.debug('Something went wrong while sending email to vendor for bulk po' + err);
                                } else {
                                    logger.debug('Sent email to vendor for bulk po for ' + mailList);
                                    

                                }
                            })
                        }
                        else{
                            if(PM_LIST_STATUS.val.length >0 && PM_LIST_STATUS.val[0] && PM_LIST_STATUS.val[0].toUpperCase() === "IN PROGRESS"){
                                logger.info("successfully processed request for creating PMList")
                                listid['pmListIds']=pmlist_id_upd;
                                listid['user'] = { "userId": BUYER_ID.val, "userType": "I" };
                                if (config.PMList.erpjob === "Y") {
                                    if (config.PMList?.erpesajob === "Yes") {
                                        let is_bulkPO = PM_LIST_NAME.val[0] ? false : true
                                        self.createS4PO(listid, res, null, is_bulkPO)    
                                    }
                                    else {
                                        if (config.PMList.erpesajob && config.PMList.erpesajob === "Yes") {
                                            res.status(200).json(outbinds);
                                        }
                                        self.createFuzePo(listid)
                                    }
                                }
                            } else {
                                if (config.PMList.erpesajob && config.PMList.erpesajob === "Yes") {
                                    res.status(200).json(outbinds);
                                    }
                                let buyer_id = BUYER_ID.val[0]
                                logger.info("successfully processed request for updating PMList")
                                if (source !== 'VP') {
                                if (config.PMList?.erpesajob === "Yes") {
                                        self.updateS4Po(pmlist_id_upd, buyer_id);
                                    }else{
                                    self.updateFuzePo(pmlist_id_upd, buyer_id);

                                    }
                                }
                            }
                        }
                    }
                }, {  autoCommit: true, rollbackNeeded: true });
            }
        }
        
        }
    });
    },
    updateFuzePo:function(pmlistid, buyer_id){
        let user={"userId": buyer_id,"userType":"I"}
        let errors=[];
        let output={};
        let result=[]
        for(let i=0;i<pmlistid.length;i++){
        let url=config.erpServiceUrl+`/getPoUpdateRequest?pmlistid=${pmlistid[i]}`;
        var args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "user":JSON.stringify(user)
            },
        };
        restClient.get(url, args, function (data, response) {
            logger.info("## 1erpfuzeSyncup ## => creating PO data  :");
            if (data && data['errors'] && data['errors'].length>0) {
                logger.info(`## Test ## => Error while creating po`);
                let err = new error('500', 'Internal Server Error', `Server Error while creating po `);
                errors=[...errors,err]
                output.errors = err
               
            } else {
                result=[...result,data];
                output.result=result;
                
            }
        })
    }
    },
    savePMList: function (body, poReferenceName, requestPO = false, status, res, ignoreRes = null) {
        if (body.createList.pmList.ps_item_id == 'EXP-TWRINSP-CELL' && body.createList.pmList.market.toLowerCase() == 'north central' && body.createList.pmList.pm_type.indexOf('TOWER') == 0) {
            let self = this;
            let query = queryFactory.fetchQuery('getPMTypesRefConfigData');
            query += ` and ATTRIBUTE_TYPE ='NNDU4_PCBU'`
            oraUtil.execute(query, { id: 12 }, function (err, result, outbinds, rowsAffected) {
                if (err) {
                    err = new error("500", "Internal server error", "Something went wrong while getting tower data.");
                    logger.info("Error in getting tower PM List sites form ref table: " + err);
                    let output = {};
                    output['errors'] = err
                    res.status(400).json({ output });
                }
                else {
                    let psLocIdsList = {};
                    result.forEach(i => psLocIdsList[i.ATTRIBUTE_VALUE] = i.ATTRIBUTE_CATEGORY)
                    body.createList.siteOrSwitchList = body.createList.siteOrSwitchList.map(i => psLocIdsList[i.ps_loc_id] ? { ...i, company_po_bu: 'isNNDU4-' + i.company_po_bu } : i)
                    let processedList = new createPMList(body, poReferenceName, status, requestPO, false, pmListNamesArray).list;
                    let batchArrData = processedList.batchesArray;
                    let indexArray = [];
                    /* if (status == 'IN PROGRESS') {
                        processedList.pmListArray.PM_LIST_STATUS.forEach((i, ind) => (i !== 'MISMATCHED') ? processedList.pmListArray.PM_LIST_STATUS[ind]='DRAFT' : null);
                    } */
                    return self.savePMListtoIOP(processedList, res, ignoreRes);
                }
            });
        } else {
            let processedList = new createPMList(body, poReferenceName, status, requestPO, false, pmListNamesArray).list;
            let batchArrData = processedList.batchesArray;
            let indexArray = [];
            /* if (status == 'IN PROGRESS') {
                processedList.pmListArray.PM_LIST_STATUS.forEach((i, ind) => (i !== 'MISMATCHED') ? processedList.pmListArray.PM_LIST_STATUS[ind]='DRAFT' : null);
            } */

            return this.savePMListtoIOP(processedList, res, ignoreRes);
        }
    },
    savePMListByFE: function (reqBody, poReferenceName, requestPO, PMListStatus, res, ignoreRes = null) {
        // poReferenceName = poReferenceName.split('-')[0] + '-';
        if (reqBody && reqBody.createList && reqBody.createList.siteOrSwitchList.length) {
            let siteData = reqBody.createList.siteOrSwitchList;
            let pmLists = {};
            for (let index = 0; index < siteData.length; index++) {
                if (pmLists[siteData[index]['fe']]) {
                    pmLists[siteData[index]['fe']]['createList']['siteOrSwitchList'].push(siteData[index]);
                } else {
                    let pmData = reqBody.createList.pmList;
                    pmLists[siteData[index]['fe']] = {
                        "createList": {
                            "pmList": {
                                "pm_list_year": pmData.pm_list_year,
                                "pm_type": pmData.pm_type,
                                "frequency": pmData.frequency,
                                "market": pmData.market,
                                "sub_market": pmData.sub_market,
                                "pm_group": pmData.pm_group,
                                "manager": pmData.manager,
                                "manager_id": pmData.manager_id,
                                "location_type": pmData.location_type,
                                "ps_item_id": pmData.ps_item_id,
                                "buyer": siteData[index]['fe'],
                                "creator": pmData.creator,
                                "approver": pmData.approver,
                                "vendor_id": pmData.vendor_id,
                                "vendor_name": pmData.vendor_name,
                                "vendor_psid": pmData.vendor_psid,
                                "po_bu": pmData.po_bu,
                                "cost_center": pmData.cost_center,
                                "product_cd": pmData.product_cd,
                                "expense_proj_id": pmData.expense_proj_id,
                                "po_email_distro": pmData.po_email_distro,
                                "po_num": null,
                                "pm_list_status": PMListStatus,
                                "ps_poll_ind": pmData.ps_poll_ind,
                                "po_entered_date": pmData.po_entered_date,
                                "apply_pm_vendor": pmData.apply_pm_vendor,
                                "po_status": null,
                                "buyer_id": siteData[index]['fe_id'] || null,
                                "emp_id": siteData[index]['emp_id'] || null,
                                "enterprise_id": siteData[index]['enterprise_id'] || null,
                                "createdBy_EID": pmData.createdBy_EID,
                                "modifiedBy_EID": pmData.modifiedBy_EID,
                                "mmid": pmData.mmid || null,
                                "wbs_element": pmData.wbs_element || null,
                                "vendor_mdgid": pmData.vendor_mdgid || null,
                                "is_list_completed": pmData.is_list_completed || "N",
                                "is_vendor_requested": pmData.is_vendor_requested || "N",
                                "buyer_email": siteData[index].buyer_email || null,
                                "vendor_email": pmData.vendor_email || null,
                                "manager_email": pmData.manager_email || null,
                                "creator_email": pmData.creator_email || null,
                                "is_created_by_fe": pmData.is_created_by_fe || 'N',
                                "associated_type_id": []
                            },
                            "siteOrSwitchList": [siteData[index]]
                        }
                    }
                }
            }
            let FEUsersArray = Object.values(pmLists);
            let processedList = {
                pmListArray: {
                    PM_LIST_NAME: [],
                    PM_LIST_YEAR: [],
                    PM_TYPE: [],
                    FREQUENCY: [],
                    MARKET: [],
                    SUB_MARKET: [],
                    PM_GROUP: [],
                    PM_MANAGER: [],
                    PM_MANAGER_ID: [],
                    LOCATION_TYPE: [],
                    PS_ITEM_ID: [],
                    BUYER: [],
                    CREATER: [],
                    APPROVER: [],
                    VENDOR_ID: [],
                    VENDOR_NAME: [],
                    VENDOR_PSID: [],
                    PO_BU: [],
                    COST_CENTER: [],
                    PRODUCT_CD: [],
                    EXPENSE_PROJ_ID: [],
                    PO_EMAIL_DISTRO: [],
                    PO_NUM: [],
                    PM_LIST_STATUS: [],
                    PS_POLL_IND: [],
                    NOTIFY_POTEAM: [],
                    PO_ENTERED_DATE: [],
                    APPLY_PM_VENDOR: [],
                    PO_STATUS: [],
                    BUYER_ID: [],
                    EMP_ID: [],
                    ENTERPRISE_ID: [],
                    modifiedBy_EID:[],
                    createdBy_EID:[],
                    MMID: [],
                    WBS_ELEMENT: [],
                    IS_COMPLETED: [],
                    IS_VENDOR_REQUESTED: [],
                    BUYER_EMAIL: [],
                    MANAGER_EMAIL: [],
                    VENDOR_EMAIL: [],
                    CREATOR_EMAIL: [],
                    VENDOR_MDGID: [],
                    PM_COMPANY_CODE: [],
                    IS_CREATED_BY_FE: [],
                    ASSOCIATED_TYPE_ID: []
                },
                pmListItemArray: {
                    PM_LOCATION_NAME: [],
                    PM_LOCATION_STATUS: [],
                    PM_LOCATION_UNID: [],
                    PS_LOCATION_ID: [],
                    LOCUS_ID: [],
                    ITEM_MMID: [],
                    PM_EQUIPMENT_MAKER: [],
                    PM_LOCATION_ONAIR_DATE: [],
                    PM_LOCATION_CALLOUTZONE: [],
                    SWITCH_NAME: [],
                    LOCATION_MANAGER: [],
                    LOCATION_MANAGER_ID: [],
                    FIELDENGINEER: [],
                    FIELDENGINEER_ID: [],
                    PM_COST: [],
                    LOCATION_PRIORITY: [],
                    EQUIPMENT_STATUS: [],
                    PM_ITEM_START_DATE: [],
                    DEFAULT_DUEDATE : [],
                    PM_INTERVAL : [],
                    LAST_PM_COMPLETEDDATE: [],
                    PM_ITEM_DUE_DATE: [],
                    PM_ITEM_STATUS: [],
                    DEFAULT_PM_VENDOR_ID: [],
                    DEFAULT_PM_VENDOR_NAME: [],
                    INCLUDED_IN_PMLIST: [],
                    PO_ITEM_ID: [],
                    MDG_ID: [],
                    DESCRIPTION: [],
                    TOTAL_COST: [],
                    SCHEDULED_DATE: [],
                    PO_ITEM_DESCRIPTION: [],
                    EQUIPMENT_UNID: [],
                    FIRE_ZONE_SECTOR: [],
                    INSPECTION_TYPE: [],
                    COMPANY_CODE: []
                },
                batchesArray: []
            };
            let buyersList = [];
            let buyerYearString = poReferenceName.substr(poReferenceName.lastIndexOf('-') + 1, poReferenceName.length)
            poReferenceName = poReferenceName.substr(0, poReferenceName.lastIndexOf('-') + 1);
            for (let indx = 0; indx < FEUsersArray.length; indx++) {
                let pmBuyerName = '';
                let buyerName = FEUsersArray[indx]['createList']['pmList']['buyer'].split(',');
                let fname = buyerName[1].trim()
                let lname = buyerName[0]
                let pmYear = FEUsersArray[0]['createList']['pmList']['pm_list_year'] + '';
                let buyerNameConstructLength = 27 - (poReferenceName + pmYear).length;
                let lnameConstructLength = buyerNameConstructLength - 4

                if (lname.length > lnameConstructLength) {
                    pmBuyerName = lname.toUpperCase().substr(0, lnameConstructLength)
                } else {
                    pmBuyerName = lname.toUpperCase()
                }

                let fnamesubstrLength = buyerNameConstructLength - pmBuyerName.length - 2
                pmBuyerName += fname.toUpperCase().substr(0, fnamesubstrLength)

                let managerName = FEUsersArray[indx]['createList']['pmList']['manager'].toUpperCase().split(',')
                managerName[1] = managerName[1].trim()
                managerName = managerName[0][0] + managerName[1][0]

                let poRefname = poReferenceName + pmBuyerName + managerName + pmYear

                let processedData = new createPMList(FEUsersArray[indx], poRefname, PMListStatus, requestPO, true, pmListNamesArray).list;

                processedList.batchesArray = processedList.batchesArray.concat(processedData.batchesArray);
                if (!(processedData.pmListArray && processedData.pmListArray.PM_LIST_NAME)) {
                    let err = new error("400", "Something went wrong while updating data.Please check the data.", 'Please Send valid sites data. ' + processedData.error);
                    let output = {}
                    output['errors'] = err;
                    res.status(400).json({ output, processedList });
                }
                processedList.pmListArray.PM_LIST_NAME.push(...processedData.pmListArray.PM_LIST_NAME);
                processedList.pmListArray.PM_LIST_YEAR.push(...processedData.pmListArray.PM_LIST_YEAR);
                processedList.pmListArray.PM_TYPE.push(...processedData.pmListArray.PM_TYPE);
                processedList.pmListArray.FREQUENCY.push(...processedData.pmListArray.FREQUENCY);
                processedList.pmListArray.MARKET.push(...processedData.pmListArray.MARKET);
                processedList.pmListArray.SUB_MARKET.push(...processedData.pmListArray.SUB_MARKET);
                processedList.pmListArray.PM_GROUP.push(...processedData.pmListArray.PM_GROUP);
                processedList.pmListArray.PM_MANAGER.push(...processedData.pmListArray.PM_MANAGER);
                processedList.pmListArray.PM_MANAGER_ID.push(...processedData.pmListArray.PM_MANAGER_ID);
                processedList.pmListArray.LOCATION_TYPE.push(...processedData.pmListArray.LOCATION_TYPE);
                processedList.pmListArray.PS_ITEM_ID.push(...processedData.pmListArray.PS_ITEM_ID);
                processedList.pmListArray.BUYER.push(...processedData.pmListArray.BUYER);
                processedList.pmListArray.CREATER.push(...processedData.pmListArray.CREATER);
                processedList.pmListArray.APPROVER.push(...processedData.pmListArray.APPROVER);
                processedList.pmListArray.VENDOR_ID.push(...processedData.pmListArray.VENDOR_ID);
                processedList.pmListArray.VENDOR_NAME.push(...processedData.pmListArray.VENDOR_NAME);
                processedList.pmListArray.VENDOR_PSID.push(...processedData.pmListArray.VENDOR_PSID);
                processedList.pmListArray.PO_BU.push(...processedData.pmListArray.PO_BU);
                processedList.pmListArray.COST_CENTER.push(...processedData.pmListArray.COST_CENTER);
                processedList.pmListArray.PRODUCT_CD.push(...processedData.pmListArray.PRODUCT_CD);
                processedList.pmListArray.EXPENSE_PROJ_ID.push(...processedData.pmListArray.EXPENSE_PROJ_ID);
                processedList.pmListArray.PO_EMAIL_DISTRO.push(...processedData.pmListArray.PO_EMAIL_DISTRO);
                processedList.pmListArray.PO_NUM.push(...processedData.pmListArray.PO_NUM);
                processedList.pmListArray.PM_LIST_STATUS.push(...processedData.pmListArray.PM_LIST_STATUS);
                processedList.pmListArray.PS_POLL_IND.push(...processedData.pmListArray.PS_POLL_IND);
                processedList.pmListArray.PO_ENTERED_DATE.push(...processedData.pmListArray.PO_ENTERED_DATE);
                processedList.pmListArray.NOTIFY_POTEAM.push(...processedData.pmListArray.NOTIFY_POTEAM);
                processedList.pmListArray.APPLY_PM_VENDOR.push(...processedData.pmListArray.APPLY_PM_VENDOR);
                processedList.pmListArray.PO_STATUS.push(...processedData.pmListArray.PO_STATUS);
                processedList.pmListArray.BUYER_ID.push(...processedData.pmListArray.BUYER_ID);
                processedList.pmListArray.EMP_ID.push(...processedData.pmListArray.EMP_ID);
                processedList.pmListArray.ENTERPRISE_ID.push(...processedData.pmListArray.ENTERPRISE_ID);
                processedList.pmListArray.createdBy_EID.push(...processedData.pmListArray.createdBy_EID);
                processedList.pmListArray.modifiedBy_EID.push(...processedData.pmListArray.modifiedBy_EID);
                processedList.pmListArray.MMID.push(...processedData.pmListArray.MMID);
                processedList.pmListArray.WBS_ELEMENT.push(...processedData.pmListArray.WBS_ELEMENT);
                processedList.pmListArray.IS_COMPLETED.push(...processedData.pmListArray.IS_COMPLETED);
                processedList.pmListArray.IS_VENDOR_REQUESTED.push(...processedData.pmListArray.IS_VENDOR_REQUESTED);
                processedList.pmListArray.BUYER_EMAIL.push(...processedData.pmListArray.BUYER_EMAIL);
                processedList.pmListArray.MANAGER_EMAIL.push(...processedData.pmListArray.MANAGER_EMAIL);
                processedList.pmListArray.VENDOR_EMAIL.push(...processedData.pmListArray.VENDOR_EMAIL);
                processedList.pmListArray.CREATOR_EMAIL.push(...processedData.pmListArray.CREATOR_EMAIL);
                processedList.pmListArray.VENDOR_MDGID.push(...processedData.pmListArray.VENDOR_MDGID);
                processedList.pmListArray.PM_COMPANY_CODE.push(...processedData.pmListArray.PM_COMPANY_CODE);
                processedList.pmListArray.IS_CREATED_BY_FE.push(...processedData.pmListArray.IS_CREATED_BY_FE);
                processedList.pmListArray.ASSOCIATED_TYPE_ID.push(...processedData.pmListArray.ASSOCIATED_TYPE_ID);

                processedList.pmListItemArray.PM_LOCATION_NAME.push(...processedData.pmListItemArray.PM_LOCATION_NAME);
                processedList.pmListItemArray.PM_LOCATION_STATUS.push(...processedData.pmListItemArray.PM_LOCATION_STATUS);
                processedList.pmListItemArray.PM_LOCATION_UNID.push(...processedData.pmListItemArray.PM_LOCATION_UNID);
                processedList.pmListItemArray.PS_LOCATION_ID.push(...processedData.pmListItemArray.PS_LOCATION_ID);
                processedList.pmListItemArray.LOCUS_ID.push(...processedData.pmListItemArray.LOCUS_ID);
                processedList.pmListItemArray.ITEM_MMID.push(...processedData.pmListItemArray.ITEM_MMID);
                processedList.pmListItemArray.PM_EQUIPMENT_MAKER.push(...processedData.pmListItemArray.PM_EQUIPMENT_MAKER);
                processedList.pmListItemArray.PM_LOCATION_ONAIR_DATE.push(...processedData.pmListItemArray.PM_LOCATION_ONAIR_DATE);
                processedList.pmListItemArray.PM_LOCATION_CALLOUTZONE.push(...processedData.pmListItemArray.PM_LOCATION_CALLOUTZONE);
                processedList.pmListItemArray.SWITCH_NAME.push(...processedData.pmListItemArray.SWITCH_NAME);
                processedList.pmListItemArray.LOCATION_MANAGER.push(...processedData.pmListItemArray.LOCATION_MANAGER);
                processedList.pmListItemArray.LOCATION_MANAGER_ID.push(...processedData.pmListItemArray.LOCATION_MANAGER_ID);
                processedList.pmListItemArray.FIELDENGINEER.push(...processedData.pmListItemArray.FIELDENGINEER);
                processedList.pmListItemArray.FIELDENGINEER_ID.push(...processedData.pmListItemArray.FIELDENGINEER_ID);
                processedList.pmListItemArray.PM_COST.push(...processedData.pmListItemArray.PM_COST);
                processedList.pmListItemArray.LOCATION_PRIORITY.push(...processedData.pmListItemArray.LOCATION_PRIORITY);
                processedList.pmListItemArray.EQUIPMENT_STATUS.push(...processedData.pmListItemArray.EQUIPMENT_STATUS);
                processedList.pmListItemArray.PM_ITEM_START_DATE.push(...processedData.pmListItemArray.PM_ITEM_START_DATE);
                processedList.pmListItemArray.DEFAULT_DUEDATE.push(...processedData.pmListItemArray.DEFAULT_DUEDATE);
                processedList.pmListItemArray.PM_INTERVAL.push(...processedData.pmListItemArray.PM_INTERVAL);
                processedList.pmListItemArray.LAST_PM_COMPLETEDDATE.push(...processedData.pmListItemArray.LAST_PM_COMPLETEDDATE);
                processedList.pmListItemArray.PM_ITEM_DUE_DATE.push(...processedData.pmListItemArray.PM_ITEM_DUE_DATE);
                processedList.pmListItemArray.PM_ITEM_STATUS.push(...processedData.pmListItemArray.PM_ITEM_STATUS);
                processedList.pmListItemArray.DEFAULT_PM_VENDOR_ID.push(...processedData.pmListItemArray.DEFAULT_PM_VENDOR_ID);
                processedList.pmListItemArray.DEFAULT_PM_VENDOR_NAME.push(...processedData.pmListItemArray.DEFAULT_PM_VENDOR_NAME);
                processedList.pmListItemArray.INCLUDED_IN_PMLIST.push(...processedData.pmListItemArray.INCLUDED_IN_PMLIST);
                processedList.pmListItemArray.PO_ITEM_ID.push(...processedData.pmListItemArray.PO_ITEM_ID);
                processedList.pmListItemArray.MDG_ID.push(...processedData.pmListItemArray.MDG_ID);
                processedList.pmListItemArray.DESCRIPTION.push(...processedData.pmListItemArray.DESCRIPTION);
                processedList.pmListItemArray.TOTAL_COST.push(...processedData.pmListItemArray.TOTAL_COST);
                processedList.pmListItemArray.SCHEDULED_DATE.push(...processedData.pmListItemArray.SCHEDULED_DATE);
                processedList.pmListItemArray.PO_ITEM_DESCRIPTION.push(...processedData.pmListItemArray.PO_ITEM_DESCRIPTION);
                processedList.pmListItemArray.EQUIPMENT_UNID.push(...processedData.pmListItemArray.EQUIPMENT_UNID);
                processedList.pmListItemArray.FIRE_ZONE_SECTOR.push(...processedData.pmListItemArray.FIRE_ZONE_SECTOR);
                processedList.pmListItemArray.INSPECTION_TYPE.push(...processedData.pmListItemArray.INSPECTION_TYPE);
                processedList.pmListItemArray.COMPANY_CODE.push(...processedData.pmListItemArray.COMPANY_CODE);
            }
            return this.savePMListtoIOP(processedList, res, ignoreRes);
        }
    },
    savePMListtoIOP: function (processedList, res, ignoreRes = null) {
        let output = {};
        let resArray = new Array();
        let self = this;
        let query = queryFactory.fetchQuery('insertPmList');
        if (!(Object.keys(processedList.pmListArray).length > 0 && Object.keys(processedList.pmListItemArray).length > 0)) {
            logger.debug("Error in inserting PM List: " + processedList.error);
            let err = new error("400", "Something went wrong while processing the data.Please check the key names and data that is being sent ", processedList.error.toString());
            let output = {}
            output['errors'] = err;
            res.status(400).json(output);
        }

        let eqType = pmPOTypeRefData.find(i => ([i.PM_TYPE_NAME].includes(processedList.pmListArray.PM_TYPE[0]) && [i.PO_ITEM_ID, i.CHILD_ITEM_ID].includes(processedList.pmListArray.PS_ITEM_ID[0])));
        eqType = eqType.EQUIPMENT_TYPE || "HVAC";
        let syncObject = {
            market: processedList.pmListArray.MARKET[0],
            submarket: processedList.pmListArray.SUB_MARKET[0],
            mgrId: processedList.pmListArray.PM_MANAGER_ID[0],
            pmType: eqType,
            location: 'SITE'
        }

        let PM_LIST_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PM_LIST_NAME };
        let PM_LIST_YEAR = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PM_LIST_YEAR };
        let PM_TYPE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PM_TYPE };
        let FREQUENCY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.FREQUENCY };
        let MARKET = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.MARKET };
        let SUB_MARKET = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.SUB_MARKET };
        let PM_GROUP = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PM_GROUP };
        let PM_MANAGER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PM_MANAGER };
        let PM_MANAGER_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PM_MANAGER_ID };
        let LOCATION_TYPE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.LOCATION_TYPE };
        let PS_ITEM_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PS_ITEM_ID };
        let BUYER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.BUYER };
        let CREATER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.CREATER };
        let APPROVER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.APPROVER };
        let VENDOR_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.VENDOR_ID };
        let VENDOR_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.VENDOR_NAME };
        let VENDOR_PSID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.VENDOR_PSID };
        let PO_BU = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PO_BU };
        let COST_CENTER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.COST_CENTER };
        let PRODUCT_CD = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PRODUCT_CD };
        let EXPENSE_PROJ_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.EXPENSE_PROJ_ID };
        let PO_EMAIL_DISTRO = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PO_EMAIL_DISTRO };
        let PO_NUM = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PO_NUM };
        let PM_LIST_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PM_LIST_STATUS };
        let PS_POLL_IND = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PS_POLL_IND };
        let NOTIFY_POTEAM = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.NOTIFY_POTEAM };
        let APPLY_PM_VENDOR = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.APPLY_PM_VENDOR };
        let PO_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PO_STATUS };
        let BUYER_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.BUYER_ID };
        let EMP_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.EMP_ID };
        let ENTERPRISE_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.ENTERPRISE_ID };
        let createdBy_EID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.createdBy_EID };
        let modifiedBy_EID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.modifiedBy_EID };
        let WBS_ELEMENT = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.WBS_ELEMENT };
        let MMID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.MMID };
        let PO_ENTERED_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PO_ENTERED_DATE };
        let IS_COMPLETED = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.IS_COMPLETED };
        let IS_VENDOR_REQUESTED = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.IS_VENDOR_REQUESTED };
        let BUYER_EMAIL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.BUYER_EMAIL };
        let MANAGER_EMAIL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.MANAGER_EMAIL };
        let VENDOR_EMAIL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.VENDOR_EMAIL };
        let CREATOR_EMAIL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.CREATOR_EMAIL };
        let VENDOR_MDGID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.VENDOR_MDGID };
        let PM_COMPANY_CODE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.PM_COMPANY_CODE };
        let IS_CREATED_BY_FE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.IS_CREATED_BY_FE };
        let ASSOCIATED_TYPE_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListArray.ASSOCIATED_TYPE_ID };

        let PM_LOCATION_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_LOCATION_NAME };
        let PM_LOCATION_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_LOCATION_STATUS };
        let PM_LOCATION_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_LOCATION_UNID };
        let PS_LOCATION_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PS_LOCATION_ID };
        let LOCUS_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.LOCUS_ID };
        let ITEM_MMID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.ITEM_MMID };
        let PM_EQUIPMENT_MAKER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_EQUIPMENT_MAKER };
        let PM_LOCATION_ONAIR_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_LOCATION_ONAIR_DATE };
        let PM_LOCATION_CALLOUTZONE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_LOCATION_CALLOUTZONE };
        let SWITCH_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.SWITCH_NAME };
        let LOCATION_MANAGER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.LOCATION_MANAGER };
        let LOCATION_MANAGER_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.LOCATION_MANAGER_ID };
        let FIELDENGINEER = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.FIELDENGINEER };
        let FIELDENGINEER_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.FIELDENGINEER_ID };
        let PM_COST = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_COST };
        let LOCATION_PRIORITY = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.LOCATION_PRIORITY };
        let EQUIPMENT_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.EQUIPMENT_STATUS };
        let PM_ITEM_START_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_ITEM_START_DATE };
        let DEFAULT_DUEDATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.DEFAULT_DUEDATE };
        let PM_INTERVAL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_INTERVAL };
        let LAST_PM_COMPLETEDDATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.LAST_PM_COMPLETEDDATE };
        let PM_ITEM_DUE_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_ITEM_DUE_DATE };
        let PM_ITEM_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PM_ITEM_STATUS };
        let DEFAULT_PM_VENDOR_ID = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.DEFAULT_PM_VENDOR_ID };
        let DEFAULT_PM_VENDOR_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.DEFAULT_PM_VENDOR_NAME };
        let INCLUDED_IN_PMLIST = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.INCLUDED_IN_PMLIST };
        let PO_ITEM_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PO_ITEM_ID };
        let MDG_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.MDG_ID };
        let DESCRIPTION = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.DESCRIPTION };
        let TOTAL_COST = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.TOTAL_COST };
        let SCHEDULED_DATE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.SCHEDULED_DATE };
        let PO_ITEM_DESCRIPTION = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.PO_ITEM_DESCRIPTION };
        let EQUIPMENT_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.EQUIPMENT_UNID };
        let FIRE_ZONE_SECTOR = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.FIRE_ZONE_SECTOR };
        let INSPECTION_TYPE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.INSPECTION_TYPE };
        let COMPANY_CODE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: processedList.pmListItemArray.COMPANY_CODE };

        let batchesArray = { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: processedList.batchesArray };

        let params = {
            PM_LIST_NAME,
            PM_LIST_YEAR,
            PM_TYPE,
            FREQUENCY,
            MARKET,
            SUB_MARKET,
            PM_GROUP,
            PM_MANAGER,
            PM_MANAGER_ID,
            LOCATION_TYPE,
            PS_ITEM_ID,
            BUYER,
            CREATER,
            APPROVER,
            VENDOR_ID,
            VENDOR_NAME,
            VENDOR_PSID,
            PO_BU,
            COST_CENTER,
            PRODUCT_CD,
            EXPENSE_PROJ_ID,
            PO_EMAIL_DISTRO,
            PO_NUM,
            PM_LIST_STATUS,
            PS_POLL_IND,
            PO_ENTERED_DATE,
            NOTIFY_POTEAM,
            APPLY_PM_VENDOR,
            PO_STATUS,
            BUYER_ID,
            EMP_ID,
            ENTERPRISE_ID,
            createdBy_EID,
            modifiedBy_EID,
            WBS_ELEMENT,
            MMID,
            IS_COMPLETED,
            IS_VENDOR_REQUESTED,
            BUYER_EMAIL,
            MANAGER_EMAIL,
            VENDOR_EMAIL,
            CREATOR_EMAIL,
            VENDOR_MDGID,
            PM_COMPANY_CODE,
            IS_CREATED_BY_FE,
            ASSOCIATED_TYPE_ID,

            PM_LOCATION_NAME,
            PM_LOCATION_STATUS,
            PM_LOCATION_UNID,
            PS_LOCATION_ID,
            LOCUS_ID,
            ITEM_MMID,
            PM_EQUIPMENT_MAKER,
            PM_LOCATION_ONAIR_DATE,
            PM_LOCATION_CALLOUTZONE,
            SWITCH_NAME,
            LOCATION_MANAGER,
            LOCATION_MANAGER_ID,
            FIELDENGINEER,
            FIELDENGINEER_ID,
            PM_COST,
            LOCATION_PRIORITY,
            EQUIPMENT_STATUS,
            PM_ITEM_START_DATE,
            DEFAULT_DUEDATE,
            PM_INTERVAL,
            LAST_PM_COMPLETEDDATE,
            PM_ITEM_DUE_DATE,
            PM_ITEM_STATUS,
            DEFAULT_PM_VENDOR_ID,
            DEFAULT_PM_VENDOR_NAME,
            INCLUDED_IN_PMLIST,
            PO_ITEM_ID,
            MDG_ID,
            DESCRIPTION,
            TOTAL_COST,
            SCHEDULED_DATE,
            PO_ITEM_DESCRIPTION,
            EQUIPMENT_UNID,
            FIRE_ZONE_SECTOR,
            INSPECTION_TYPE,
            COMPANY_CODE,

            batchesArray,
            PM_LIST_ITEM_LENGTH: processedList.pmListItemArray.PM_LOCATION_NAME.length,
            PM_LIST_LENGTH: processedList.pmListArray.PM_LIST_NAME.length,
            RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
        }

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                let errorList = (err + '').split('\n');
                let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA-20001') || errorDetails.includes('ORA-20002')));
                errorData ? (errorData = errorData.split(':')[2]) : errorData = err + '';
                err = new error("400", "Something went wrong while inserting PMLists.Please check the data.", "" + errorData);
                logger.info("Error in inserting PM List: " + err);
                resArray = err;
                output.errors = resArray;
                res.status(400).json({ errors: output.errors });
            }
            else {
                if (outbinds && outbinds.RESULT_MSG) {
                    let lastPMListID = outbinds.RESULT_MSG;
                    let pmListIds =  lastPMListID.split(',').map(id => parseInt(id));
                    // for (let i = 0; i < processedList.batchesArray.length; i++) {
                    //     pmListIds.push(lastPMListID);
                    //     lastPMListID = lastPMListID - 1;
                    // }
                    logger.info("Created pmListIds: "+ pmListIds);
                    let statusArray = processedList.pmListArray.PM_LIST_STATUS.filter(i => i != 'ON HOLD')
                    if (config.PMList.erpjob === "N" && NOTIFY_POTEAM.val.includes('Y') && statusArray.length > 0) {
                        let isDryRun = (config.devDistro.emails && config.devDistro.emails.length > 0) ? true : false
                        let email = !isDryRun ? PO_EMAIL_DISTRO.val[0] : config.devDistro.emails;
                        let ccEmail = !isDryRun ? [MANAGER_EMAIL.val[0]] : config.devDistro.emails;
                        let emailPMListIds = pmListIds.join(',');
                        if (!isDryRun) {
                            if (BUYER_EMAIL.val[0] !== null && !ccEmail.includes(BUYER_EMAIL.val[0])) {
                                ccEmail.push(BUYER_EMAIL.val[0]);
                            }
                            if (CREATOR_EMAIL.val[0] !== null && !ccEmail.includes(CREATOR_EMAIL.val[0])) {
                                ccEmail.push(CREATOR_EMAIL.val[0]);
                            }
                        }
                        logger.info(`Sending Emails to po team with emails as ${email}, pmListIDs as ${emailPMListIds}`)
                        logger.info(JSON.stringify({ email, ccEmail, isDryRun, pmListId: emailPMListIds }))
                        cronController.sendEmailToPOTeam({ email, ccEmail, isDryRun, pmListId: emailPMListIds }, function (data) {
                            logger.debug("## IOP CREATE ## - Emails Sent manually:");
                            logger.info("## IOP CREATE ## - Emails Sent manually:");
                        })
                    }
                    if (IS_VENDOR_REQUESTED.val[0] == 'Y' && PM_LIST_STATUS.val[0].toUpperCase() == 'REQUESTED') {
                        let mailList = [BUYER_EMAIL.val[0]];
                        if (!mailList.includes(MANAGER_EMAIL.val[0])) {
                            mailList.push(MANAGER_EMAIL.val[0]);
                        }
                        let mailData = {
                            poRefName: PM_LIST_NAME.val[0],
                            vendorName: VENDOR_NAME.val[0]
                        }
                        commonController.sendStatusEmailNotification('bulkPOBuyerNotifier', mailList, mailData, function (data, err) {
                            if (err) {
                                logger.debug('Something went wrong while sending email to vendor for bulk po' + err);
                            } else {
                                logger.debug('Sent email to vendor for bulk po');
                            }
                        })
                    }
                    logger.info('syncing sites with the folowing data', syncObject)
                    commonController.syncSitesWithOtherPMService(syncObject);
                                        if (ignoreRes) {
                        if (typeof ignoreRes == 'function') {
                            ignoreRes(pmListIds, null);
                        } else {
                            ignoreRes = { ...ignoreRes, newPMList: pmListIds }
                            var listid = {};
                            listid['pmListIds'] = pmListIds;
                            listid['user'] = { "userId": BUYER_ID.val, "userType": "I" };
                            if (config.PMList.erpjob === "Y" && PM_LIST_STATUS.val[0].toUpperCase() === 'IN PROGRESS') {
                                if(config.PMList.erpesajob === "Yes"){
                                    self.createS4PO(listid)   
                                }
                                else self.createFuzePo(listid)
                            }
                            return self.archiveParentPMlist(ignoreRes, res)
                        }
                    } else {
                        var listid={};
                        listid['pmListIds'] = pmListIds;
                        listid['user']={"userId":BUYER_ID.val,"userType":"I"};
                        if (config.PMList.erpjob === "Y" && PM_LIST_STATUS.val[0].toUpperCase() === 'IN PROGRESS') {
                            if (config.PMList.erpesajob === "Yes") {
                                return self.createS4PO(listid, res, function (data, err) {})
                            }
                            else return self.createFuzePo(listid, res, function (data, err) {})
                        }
                        else{
                            res.status(200).json({ 'RESULT_MSG': pmListIds })
                        }
                    }
                } else {
                    res.status(200).json(outbinds);
                }
            }
        }, { rollbackNeeded: false, isResultSet: false });
    },
    bulkresubmit: function(req, res){
        let self = this;
        let query = queryFactory.fetchQuery('getErrorPOsResubmit');
        let submarket = req.query.submarket;
        oraUtil.execute(query, {submarket}, function (err, result, outbinds, rowsAffected) {
            if (err) {
                return res.status(500).json({message:"Error occurred while fetching Re-submission Details"})
            }
            else {
                let createError = [];
                let updateError = [];
                logger.info("Data from Re-submit view "+result)
                for(let i=0; i<result.length; i++){
                    if(result[i].PO_STATUS == "PO Create Error"){
                        createError.push(result[i].PM_LIST_ID);
                    }else{
                        updateError.push(result[i].PM_LIST_ID);
                    }
                }
                
                //Resubmit PO Create Error
                if(createError.length > 0){
                    let lists = {};
                    let query = queryFactory.fetchQuery('updateToInprogress');
                    let ids = createError.toString();
                    query += ids+')';
                    oraUtil.execute(query, {}, function (err, result, outbinds, rowsAffected) {
                        if(err){
                            logger.info("Error while updating to Inprogress status" + err)
                        }else{
                            lists["pmListIds"] = createError;
                            logger.info("Re-submit for create PO for pmlistids started: "+createError);
                            self.createS4PO(lists);
                            res.status(200).json({message:"Re-submission completed"});
                        }
                    })
                }

                 //Resubmit PO Update Error
                if(updateError.length > 0){
                    logger.info("Re-submit for update PO for pmlistids started: "+updateError);
                    self.updateS4Po(updateError,null);
                    // for(let i=0; i<updateError.length; i++){
                    //     self.updateS4Po([updateError[i]],null)
                    // }
                    res.status(200).json({message:"Re-submission completed"});
                }
               
                logger.info("## Resubmit ## - Success");
            }
        });
    },
    createS4PO: function (req, res, cb, bulkpo) {
        logger.info("## ESA create ## => Create PO ESA for pmlistid: " + req.pmListIds)
        let ids = (req.pmListIds) ? req.pmListIds : req.body.pmListIds
        let result = []
        let errors = []
        let output = {}
        let c = 0;
        // output['RESULT_MSG'] = ids;
        async.series([
            (callback) => {
                for (var i = 0; i < ids.length; i++) {
                    if (ids) {
                        var url = `${config.erpesaServiceUrl}/esa/createpo?pmlistid=${ids[i]}`
                    }
                    var args = {
                        headers: {
                            "Accept": "application/json",
                            "Content-Type": "application/json",
                        },
                    };
                    logger.info("Create PO URL: " + url)
                    restClient.post(url, args, function (data, response) {
                        logger.info("## ESA create ## => creating PO:" );
                        logger.info(`## ESA create response for pmlistid: ## => `+ JSON.stringify(data))
                        if (data?.esaResponse?.response?.status === 'S') {
                            result = [...result, data];
                            output.result = result;
                        } else if(data.errors){
                            logger.info(`## ESA create ## => Error while creating po`);
                            let err = new error('400', 'Internal Server Error', data.errors? data.errors :`Server Error while creating po`);
                            errors = [...errors, err]
                            output.errors = errors
                        } 
                        else {
                            logger.info(`## ESA create ## => Error while creating po`);
                            let err = new error('500', 'Internal Server Error', `Server Error while creating po`);
                            errors = [...errors, err]
                            output.errors = err
                        }
                        c++;
                        if (i == c) { 
                            if(res && bulkpo){
                                if(output.errors){
                                res.status(400).json({errors: output.errors})
                                }else
                                res.status(200).json({'RESULT_MSG':'SUCCESS'})
                            }
                            callback(); 
                        }
                     

                    })
                }
               
            },
            (callback) => {
                if (res && !bulkpo) {
                    res.status(200).json({ 'RESULT_MSG': ids })
                }
            }
            //return output;
        ])
    },

    updateS4Po: function (pmlistid, buyer) {
        logger.info("## ESA Update ## => Update PO ESA for pmlistid: " + pmlistid)
        let ids = pmlistid
        let result = []
        let errors = []
        let output = {}
        let c = 0;
        // output['RESULT_MSG'] = ids;
        async.series([
            (callback) => {
                for (var i = 0; i < ids.length; i++) {
                    if (ids) {
                        var url = `${config.erpesaServiceUrl}/esa/updateESAPO?pmlistid=${ids[i]}`
                    }
                    var args = {
                        headers: {
                            "Accept": "application/json",
                            "Content-Type": "application/json",
                        },
                    };
                    logger.info("update PO URL: " + url)
                    restClient.post(url, args, function (data, response) {
                        logger.info("## ESA update ## => creating PO:" );
                        logger.info(`## ESA update response for pmlistid: ## => `+ JSON.stringify(data))
                        if (data?.esaResponse?.response?.status === 'S') {
                            result = [...result, data];
                            output.result = result;
                        } else if(data.errors){
                            logger.info(`## ESA update ## => Error while creating po`);
                            let err = new error('400', 'Internal Server Error', data.errors? data.errors :`Server Error while update po`);
                            errors = [...errors, err]
                            output.errors = errors
                        } 
                        else {
                            logger.info(`## ESA update ## => Error while creating po`);
                            let err = new error('500', 'Internal Server Error', `Server Error while update po`);
                            errors = [...errors, err]
                            output.errors = err
                        }
                        c++;
                        if (i == c) { 
                            callback(); 
                        }
                     

                    })
                }
               
            }
        ])
    },
      
    createFuzePo:function(req,res,cb){
        logger.info("## FUZE create ## => Create PO FUZE for pmlistid: " + req.pmListIds)

        let ids=(req.pmListIds)?req.pmListIds:req.body.pmListIds
        let result=[]
        let errors=[]
        let output=[]
        output['RESULT_MSG']=ids;
        async.series([
            (callback)=>{
                
        for(var i=0;i<ids.length;i++){
            if(req.pmListIds){
            var url=config.erpServiceUrl+`/createBulkPo?pmlistid=${ids[i]}`}
            else{
            var url=config.erpServiceUrl+`/createBulkPo?pmlistid=${ids[i]['id']}`}
            logger.info("Create PO URL: " + url)
            var args = {
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                    "user":(req.pmListIds)? JSON.stringify({"userId":(req.user && req.user.userId[i]),"userType":"I"}):req.headers.user
                },
            };
            restClient.post(url, args, function (data, response) {
                logger.info("## FUZE create ## => creating PO data :" );
                logger.info(`## FUZE create response for pmlistid: ## =>`+ JSON.stringify(data))

                if (data && data['errors'] && data['errors'].length==0) {
                   result=[...result,data];
                    output.result=result;
                   
                } else {
                    logger.info(`## FUZE Create ## => Error while creating po`);
                    let err = new error('500', 'Internal Server Error', `Server Error while creating po `);
                    errors=[...errors,err]
                    output.errors = err
                }
            })
             
        }
        if(i==ids.length){ callback();}
       
    },
    (callback)=>{
        if(res){
        res.status(200).json({ 'RESULT_MSG': ids})
        } 
    }
       //return output;
        ])},
    archiveParentPMlist: function (data, res) {
        let responseArr = [];
        let output = {};
        let query = queryFactory.fetchQuery('updateAttachmentId');
        let param = {

        };
        if (data && data.pmListId && data.newPMList) {
            async.series([
                function (callback) {
                    if (data.attachments && data.attachments.length > 0) {
                        let ascListIds = ''
                        data.newPMList.forEach(i => ascListIds += '|^' + i)
                        ascListIds += '|^'
                        params = {
                            pmListId: data.newPMList[0],
                            ascPMListId: ascListIds,
                            attachmentId: data.attachments[0].PM_ATTACHMENTS_ID
                        }
                        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                            if (err) {
                                err = new error("500", "Internal Server Error", "Error updating PMList attachments");
                                logger.debug("Error in updating PMList Attachments: " + err);
                                callback(err);
                            }
                            else {
                                logger.debug("updated Attachments data");
                                output['PM_ATTACHMENTS'] = { result, outbinds, rowsAffected };
                                callback();
                            }
                        }, { autoCommit: false, rollbackNeeded: true });
                    } else {
                        callback()
                    }
                },
                function (callback) {
                    query = queryFactory.fetchQuery('archivePMlist')
                    params = {
                        pmListId: data.pmListId
                    }
                    oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error archiving PMList");
                            logger.debug("Error in archiving PMList: " + err);
                            responseArr.push(err);
                            output.errors = responseArr;
                            return res.status(400).json(output);
                        }
                        else {
                            logger.debug("Archived PMlist");
                            output['archivedPMlistStatus'] = { result, outbinds, rowsAffected };
                            callback();
                        }
                    }, { autoCommit: false, rollbackNeeded: true });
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
                })
        } else {
            var err = new error("500", "Something went wrong",
                "PMListId is not a valid value while creating a new pmLists for FE_Grouped.Please contact administrator.PMLists are created");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
    },

    deletePMList: function (req, res, next) {
        logger.info("Getting all PM List Items of pmList");
        var query = queryFactory.fetchQuery('deletePMlistID');
        var responseArr = new Array();
        let itemId = req.params.pmListId;
        var output = {};
        var params = {};
        let [newAssociatedList, newListID] = [null, null];

        if (_.isEmpty(itemId) || itemId == 'undefined' || itemId == 'null') {
            var err = new error("400", "Bad Request", "Required param PM List ItemId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        } else {
            itemId = itemId.split(',').map(i => i.trim()).filter(i => i.length > 0)
        }
        params = { ...itemId };
        query = query.split(';')
        let queryLists = [];

        async.series([
            function (callback) {
                //query[0] = 'select vpl.PM_LIST_STATUS, vpa.ASSOCIATED_PM_LISTS, vpa.PM_LIST_ID,vpa.PM_ATTACHMENTS_ID from VENDORPM_LIST vpl LEFT OUTER JOIN VENDORPM_ATTACHMENTS vpa on (';
                itemId.forEach((i, ind) => {
                    query[0] += `vpa.ASSOCIATED_PM_LISTS like (CONCAT((CONCAT('%|^',${i})),'|^%'))`
                    if (ind !== itemId.length - 1) {
                        query[0] += ' or ';
                    }
                })
                query[0] += `) WHERE vpl.pm_list_id IN (${itemId.join(',')}) and vpa.ASSOCIATED_PM_LISTS LIKE (CONCAT((CONCAT('%|^',vpl.pm_list_id)),'|^%'))`;

                oraUtil.execute(query[0], {}/*params*/, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retreiving PMList details");
                        logger.debug("Error retreiving PMList details: " + err);
                        callback(err);
                    }
                    else {
                        logger.debug("Retrived PMList data => ID:" + params.itemId);
                        result = JSON.parse(JSON.stringify(result))
                        let pmListIds = itemId
                        queryLists = [];
                        if (result.length == 0) {
                            callback();
                        }
                        for (let it = 0; it < result.length; it++) {
                            let i = result[it]
                            //result.forEach(i => {
                            if (['DRAFT', 'REQUESTED', 'MISMATCHED'].includes(i.PM_LIST_STATUS)) {
                                let associatedIds = i.ASSOCIATED_PM_LISTS.split('|^').map(item => item.trim()).filter(item => item.length > 0);
                                let matched = [];
                                let unmatched = [];
                                associatedIds.forEach(id => {
                                    pmListIds.includes(id + '') ? matched.push(id) : unmatched.push(id)
                                })
                                if (matched.length == associatedIds.length) {
                                    queryLists.push('Delete from vendorpm_attachments where pm_attachments_id=' + i.PM_ATTACHMENTS_ID)
                                } else {
                                    let attachemnt_pm_list_id = i.pm_list_id;
                                    let unmathchedId = '|^' + unmatched.join('|^') + '|^'
                                    queryLists.push(`update vendorpm_attachments set pm_list_id='${unmatched[0]}', ASSOCIATED_PM_LISTS='${unmathchedId}' where pm_attachments_id= ${i.PM_ATTACHMENTS_ID}`)
                                }
                                if (it == result.length - 1) callback();
                            } else {
                                err = new error("400", "Internal Server Error", "Not a valid PMList");
                                logger.debug("Not a valid PMList: " + err);
                                callback(err)

                            }
                        }

                    }
                }, { autoCommit: false });
            },
            function (callback) {
                let count = 0;
                let errVal = false;
                if (queryLists.length == 0) {
                    callback();
                }
                output['PM_ATTACHMENTS'] = []
                for (let i = 0; i < queryLists.length; i++) {

                    oraUtil.execute(queryLists[i], {}, function (err, result, outbinds, rowsAffected) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error Updating PMList attachments");
                            logger.debug("Error in Updating PMList Attachments: " + err);
                            errVal = true
                            callback(err)
                        }
                        else {
                            logger.debug("Updated Attachments data");
                            output['PM_ATTACHMENTS'].push({ result, outbinds, rowsAffected });
                            count += 1

                            if (count == queryLists.length) callback();
                        }
                        if (errVal) {
                            callback(err);
                        }
                    }, { autoCommit: false, rollbackNeeded: true });
                }
            },
            function (callback) {
                query[3] += itemId.join(',') + ')'
                oraUtil.execute(query[3], {}, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error deleting PMList sites");
                        logger.debug("Error in deleting PMList sites: " + err);
                        callback(err);
                    }
                    else {
                        logger.debug("Deleted IOP Sites data");
                        output['IOP'] = { result, outbinds, rowsAffected };
                        callback();
                    }
                }, { autoCommit: false, rollbackNeeded: true });
            },
            function (callback) {
                query[4] += itemId.join(',') + ')'
                oraUtil.execute(query[4], {}, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error deleting PMList in PIN table");
                        logger.debug("Error in deleting PMList in PIN table: " + err);
                        callback(err);
                    }
                    else {
                        logger.debug("Deleted PMlist data in PIN table");
                        output['PIN'] = { result, outbinds, rowsAffected };
                        callback();
                    }
                }, { autoCommit: false, rollbackNeeded: true });
            },
            function (callback) {
                query[5] += itemId.join(',') + ')'
                oraUtil.execute(query[5], {}, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.debug("Error in deleting PMList attachments: " + err);
                        err = new error("500", "Internal Server Error", "Error deleting PMList attachments");
                        callback(err);
                    }
                    else {
                        logger.debug("Deleted PMlist attachment data");
                        output['LIST_ATTACHMENT'] = { result, outbinds, rowsAffected };
                        callback();
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            },
            function (callback) {
                query[6] += itemId.join(',') + ')'
                oraUtil.execute(query[6], {}, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error deleting PMList");
                        logger.debug("Error in deleting PMList: " + err);
                        callback(err);
                    }
                    else {
                        logger.debug("Deleted PMlist data");
                        output['LIST'] = { result, outbinds, rowsAffected };
                        callback();
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            }
        ], function (err, result) {
            logger.info(' update Query items are', queryLists.join('      '))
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

    getPMLists: function (req, res, next) {
        logger.info("Getting all PM Lists");
        let subMarket = req.query.subMarket;
        let market = req.query.market;
        let year = req.query.year;
        let mgrId = req.query.mgrId || null;
        let buyer = req.query.buyerName || null;
        let buyerId = req.query.buyerId || null;
        let pmListName = req.query.pmListName || '';
        let showAllPMLists = req.query.showAllPMLists || null;
        let source = req.query.source || '';
        var responseArr = new Array();
        var output = {};
        let erp_flag = 'N';
        let esa_flag = 'N';
        let erp_banner = 'N';
        let enable_sync_icon = []
        let subquery = ''
        if (source == 'planner') {
            buyer = '*'
        }

        showAllPMLists = showAllPMLists === 'true';

        let pmListData, towerData, pmRefList, pmListYears, FeandMgrs, pmListItemsStatusCount, workTaskPriority, vendorActionButtonPmlists = [null, null, null, null, null, null, null, null];
        let pmFilterMap = {};

        if (source != 'planner') {
            if (_.isEmpty(subMarket) || subMarket == 'undefined' || subMarket == 'null') {
                var err = new error("400", "Bad Request", "Required param sub market cannot be null/undefined");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }

            if (_.isEmpty(market) || market == 'undefined' || market == 'null') {
                var err = new error("400", "Bad Request", "Required param market cannot be null/undefined");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }

            if (_.isEmpty(year) || year == 'undefined' || year == 'null') {
                var err = new error("400", "Bad Request", "Required param year cannot be null/undefined");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output);
            }
        }
        vendorActionButtonPmlists = [];

        async.parallel([(callback) => {
            logger.info("Getting 1erp flag from config ref table");
            let query = queryFactory.fetchQuery('getErpfromConfig');
            let params = {};

            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    logger.debug(" Internal Server Error ");
                    let err = new error('500', 'Internal Server Error', "Error retreiving 1erp flag");
                    responseArr.push(err);
                    output.errors = responseArr;
                    callback(err);
                }
                else {
                    erp_flag = result && result.length > 0 ? result.find(i => i.ATTRIBUTE_NAME == 'ENABLE_ERP').ATTRIBUTE_VALUE : 'N'
                    erp_banner = result && result.length > 0 ? result.find(i => i.ATTRIBUTE_NAME == 'ERP_BANNER_IOP').ATTRIBUTE_VALUE : 'N'
                    esa_flag = result && result.length > 0 ? result.find(i => i.ATTRIBUTE_NAME == 'ENABLE_ESA').ATTRIBUTE_VALUE : 'N'
                    banner_message = result && result.length > 0 ? result.find(i => i.ATTRIBUTE_NAME == 'ERP_BANNER_IOP').ATTRIBUTE_DESCRIPTION : ''
                    logger.debug("Successfully retreived 1erp flag from config ref table:");
                    callback();
                }
            });
        },(callback) => {
            logger.info("Getting all PM Agent users");
            let query = queryFactory.fetchQuery('getPMRefTableData');
            let responseArr = new Array();
            let output = {};
            let params = {};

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
                    for (var i = 0; i < result.length; i++) {
                        pmRefList.push(result[i]);
                    }
                    logger.debug("Getting all PM Reference Values:" + pmRefList.length + 'items');
                    callback();
                }
            });
        },
        (callback) => {
            let getPmFilterRefQuery = queryFactory.fetchQuery('getPmFilterRef');
            let responseArr = new Array();
            let output = {};
            let params = {};
            oraUtil.execute(getPmFilterRefQuery, params, function (err, result) {
                if (err) {
                    logger.debug("Unable to get PMFilter list ");
                    let err = new error('500', 'Internal Server Error', "Unable to get PMFilter list");
                    responseArr.push(err);
                    output.errors = responseArr;
                    callback(err);
                }
                else {
                    if (result && result.length > 0) {
                        let groupByPmTypeName = _.groupBy(result, function (filterData) {
                            return filterData['PM_TYPE_NAME'];
                        });
                        let filterGroupByUi = _.mapValues(groupByPmTypeName, filters => (_.groupBy(filters, 'UI_MODULE')))
                        pmFilterMap = _.mapValues(filterGroupByUi, filter => _.mapValues(filter, res => _.sortBy(res, 'FILTER_SEQUENCE')))
                    }

                    logger.debug("Getting all PM filter Values:" + result.length + 'items');
                    callback();
                }
            });
        },
        (callback) => {
            if (source != 'planner') {
                logger.info("Getting all pmListIds for Vendor Action buttons enabling");
                let query = queryFactory.fetchQuery('getToBeVZReviewedPMlists');
                let responseArr = new Array();
                let output = {};
                let params = { pmListYear: year, market: market.toUpperCase(), sub_market: subMarket.toUpperCase() };

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.debug(" Error querying Vendor Action button Pmlists data ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned Vendor Action button related Pmlists data");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                    else {
                        for (var i = 0; i < result.length; i++) {
                            if (result[i] && result[i].PM_LIST_ID) {
                                vendorActionButtonPmlists.push(result[i].PM_LIST_ID);
                            }
                        }
                        logger.debug("Getting all Vendor Action:" + vendorActionButtonPmlists.length + 'items');
                        callback();
                    }
                });
            } else {
                callback();
            }
        },
        (callback) => {
            if (source != 'planner') {
                let managerId = mgrId ? mgrId.toUpperCase() : null;
                let url = config.opsTrackerService.url;
                let args = {
                    parameters: {
                        api_recordtype: "c2userparms",
                        api_size: 0,
                        api_fields: 'userid,fname,lname,contact,title,empid,email,alt_phone,area,region,market,managerid,enterprise_id',
                        'api_orderby': 'fname',
                        'api_where_1[key]': 'area',
                        'api_where_1[operator]': 'equals',
                        'api_where_1[value]': market,
                        'api_where_2[condition]': 'and',
                        // 'api_where_2[key]': 'region',
                        // 'api_where_2[operator]': 'equals',
                        // 'api_where_2[value]': subMarket,
                        // 'api_where_3[condition]': 'and',
                        'api_where_2[key]': 'isdisabled',
                        'api_where_2[operator]': 'equals',
                        'api_where_2[value]': '0'
                    },
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                if(config.replaceOPSAPITOIOP === 'Y'){
                    url= config.iopServiceUrl + `/contact/users?market=${market}`
                    args.parameters = {}
                }
                logger.info("url: " + url)
                restClient.get(url, args, function (data, response) {
                    if (data && data.data && data.data.listitems && data.data.listitems.length >= 0) {
                        FeandMgrs = JSON.parse(JSON.stringify(data.data.listitems));
                            FeandMgrs = FeandMgrs.map(i => {
                            let user = { ...i, userid: i.userid.toLowerCase(), managerid: i.managerid.toLowerCase() }
                            return user
                        })
                        FeandMgrs=FeandMgrs.filter(i=>!i.userid.startsWith('vp0'))
                        if (managerId && !buyer) {
                            FeandMgrs = FeandMgrs.filter(user => ((user.managerid.toUpperCase() == managerId) || (user.userid.toUpperCase() == managerId)));
                        }
                        callback();
                    } else {
                        logger.debug(" No data found for vendors ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned buyer field values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err);
                    }
                }, function (err) {
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the FE&Managers");
                    responseArr.push(err1);
                    output.errors = responseArr;
                    res.status(500).json(output);
                    callback(err);
                });
            } else {
                callback()
            }
        },
        (callback) => {

            let query = queryFactory.fetchQuery('getAllPMLists');
            let buyerColName = 'vp.buyer'
            let buyerCondition = '= :buyer'
            let showPMListsWithPOCondition = !showAllPMLists ? 'and vp.po_num is not null' : ''
            if (buyerId) {
                buyerColName = 'vp.buyer_id';
                buyer = buyerId;
            }
            if (buyer == '*') {
                buyerCondition = ' is not null'
            }
            let andCondition = 'and'
            if (source == 'planner') {
                query = query.split('WHERE')[0] + ` where vp.IS_VENDOR_REQUESTED='N' and `
                andCondition = '';
            }
            (buyer) ? query += ` ${andCondition} lower(vp.manager_id)=:mgrId ${showPMListsWithPOCondition} and lower(${buyerColName})${buyerCondition} ORDER BY vp.PM_LIST_ID` : query += ' ORDER BY vp.PM_LIST_ID'
            let params = {};
            if (source != 'planner') {
                params = { subMarket: subMarket.toUpperCase(), year }
            }
            if (buyer) {
                params = { ...params, buyer: buyer.toLowerCase(), mgrId: mgrId.toLowerCase() }
            }
            if (buyer == '*') {
                delete params.buyer
            }
            if (source == 'planner') {
                delete params.submarket
                delete params.year
            }
            subquery = 'SELECT vp.PM_LIST_ID FROM' +  query.split('FROM')[1].split('ORDER BY')[0]
            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error retriving PMLists");
                    logger.debug("Error in retriving PMLists: " + err);
                    responseArr.push(err);
                    output.errors = responseArr;
                    callback(err);
                }
                else {
                    pmListData = [];
                    towerData = [];
                    let ids = {};
                    if (pmListName) {
                        pmListData.push(result.find(res => res.PM_LIST_NAME === pmListName))
                        logger.info("Getting all PM Lists:" + pmListData);
                    }
                    else {
                        for (var i = 0; i < result.length; i++) {
                            if (['DRAFT', 'PENDING', 'PARTIALCOMPLETED'].includes(result[i].PM_LIST_STATUS)) {
                                if (!vendorActionButtonPmlists.includes(result[i].PM_LIST_ID)) {
                                    vendorActionButtonPmlists.push(result[i].PM_LIST_ID);
                                }
                            }
                            if (!Object.keys(ids).includes(result[i].PM_LIST_ID)) {
                                ids[result[i]['PM_LIST_ID']] = result[i];
                            }
                            pmListData.push(result[i]);
                        }
                        pmListData = Object.values(ids)
                        logger.debug("Getting all PM Lists:" + pmListData);
                    }
                    if ((pmListData.length == 0)) {
                        callback()
                    } else {
                        query = queryFactory.fetchQuery('getStatusCountForAllPMlists');
                        params = [];
                        let paramsq = {};
                        if (source != 'planner') {
                            paramsq = { subMarket: subMarket.toUpperCase(), year }
                        }
                        if (buyer) {
                            paramsq = { ...paramsq, buyer: buyer.toLowerCase(), mgrId: mgrId.toLowerCase() }
                        }
                        if (buyer == '*') {
                            delete paramsq.buyer
                        }
                        if (source == 'planner') {
                            delete paramsq.submarket
                            delete paramsq.year
                        }
                        params = pmListData.map(item => item.PM_LIST_ID);
                        // for (let i = 0; i < params.length; i++)
                        //     query += (i > 0) ? ", :" + i : ":" + i;
                        query += subquery + " ) GROUP BY vpi.PM_LIST_ID,vpi.PM_ITEM_STATUS";

                        oraUtil.execute(query, paramsq, function (err, result) {
                            if (err) {
                                output = {};
                                err = new error("500", "Internal Server Error", "Error retriving PMListItems Status Count");
                                logger.debug("Error in retriving PMListItems status count: " + err);
                                callback(err);
                            }
                            else {
                                let toBeReceivedPMListItemsMapper = {}
                                pmListItemsStatusCount = [];
                                workTaskPriority = [];
                                for (let i = 0; i < result.length; i++) {
                                    pmListItemsStatusCount.push(result[i]);
                                    if (['COMPLETED', 'RESUBMITTED'].includes(result[i]['PM_ITEM_STATUS'])) {
                                        toBeReceivedPMListItemsMapper[result[i]['PM_LIST_ID']] ? toBeReceivedPMListItemsMapper[result[i]['PM_LIST_ID']] += 1 : toBeReceivedPMListItemsMapper[result[i]['PM_LIST_ID']] = 1
                                    }
                                }
                                logger.info("[Getting all PM List Items status count:" + pmListItemsStatusCount.length);

                                if (buyer && pmListData.length > 0) {
                                    if (!showAllPMLists) {
                                        towerData = [];
                                        pmListData = pmListData.filter(i => {
                                            if (i.PM_TYPE_ID == 12 && !towerData.includes(i.PM_LIST_ID)) {
                                                towerData.push(i.PM_LIST_ID)
                                            }
                                            return Object.keys(toBeReceivedPMListItemsMapper).includes(i.PM_LIST_ID + '')
                                        })
                                    }
                                    query = queryFactory.fetchQuery('getSiteCompletionDate');
                                    if (towerData.length) {
                                        params = params.filter(i => !towerData.includes(i))
                                    }
                                    for (let i = 0; i < params.length; i++)
                                        query += (i > 0) ? ", :" + i : ":" + i;
                                    query += " )) where PM_ITEM_STATUS in ('COMPLETED','RESUBMITTED') group by PM_LIST_ID ";

                                    if (towerData.length) {
                                        let towerQuery = '';
                                        if (params.length) {
                                            towerQuery = ' union ' + queryFactory.fetchQuery('getSiteCompletionDate');
                                            towerQuery = towerQuery.replace('null as FIELDENGINEER_ID', 'FIELDENGINEER_ID');
                                            towerQuery = towerQuery.replace('null as FIELDENGINEER', 'FIELDENGINEER');
                                            for (let i = params.length; i < params.length + towerData.length; i++)
                                                towerQuery += (i > params.length) ? ", :" + i : ":" + i;
                                            towerQuery += " )) where PM_ITEM_STATUS in ('COMPLETED','RESUBMITTED') group by PM_LIST_ID ,FIELDENGINEER_ID, FIELDENGINEER ";
                                            query += towerQuery
                                            params = [...params, ...towerData]
                                        } else {
                                            params = towerData;
                                            query = queryFactory.fetchQuery('getSiteCompletionDate');
                                            query = query.replace('null as FIELDENGINEER_ID', 'FIELDENGINEER_ID');
                                            query = query.replace('null as FIELDENGINEER', 'FIELDENGINEER');
                                            for (let i = 0; i < towerData.length; i++)
                                                query += (i > 0) ? ", :" + i : ":" + i;
                                            query += " )) where PM_ITEM_STATUS in ('COMPLETED','RESUBMITTED') group by PM_LIST_ID ,FIELDENGINEER_ID, FIELDENGINEER";
                                        }
                                    }

                                    oraUtil.execute(query, params, function (err, result) {
                                        if (err) {
                                            err = new error("500", "Internal Server Error", "Error retriving PMLists sites which are not completedwith dueDate");
                                            logger.debug("Error in retriving PMList sites which are not completedwith dueDate: " + err);
                                            responseArr.push(err);
                                            output.errors = responseArr;
                                            callback(err);
                                        }
                                        else {
                                            let towerListData = []

                                            for (let i = 0; i < result.length; i++) {
                                                let pastDate = result[i]['PM_ITEM_COMPLETED_DATE'] ? moment(result[i]['PM_ITEM_COMPLETED_DATE']) : moment();
                                                let presentDate = moment();
                                                let diffInDays = Math.round(presentDate.diff(pastDate, "days")) + 1

                                                let priorityOfWorkTask = 'P3'
                                                if (diffInDays > 7) {
                                                    priorityOfWorkTask = 'P2'
                                                }

                                                pmListData.forEach((list, index) => {
                                                    if (towerData.includes(result[i]['PM_LIST_ID'])) {
                                                        if (list.PM_LIST_ID == result[i]['PM_LIST_ID']) {
                                                            if (pmListData[index]['PLANNER_PRIORITY']) {
                                                                towerListData.push({
                                                                    ...pmListData[index], 'BUYER': result[i]['FIELDENGINEER'], BUYER_ID: result[i]['FIELDENGINEER_ID'],
                                                                    'PLANNER_PRIORITY': priorityOfWorkTask
                                                                })
                                                            } else {
                                                                pmListData[index] = {
                                                                    ...pmListData[index], 'BUYER': result[i]['FIELDENGINEER'], BUYER_ID: result[i]['FIELDENGINEER_ID'],
                                                                    'PLANNER_PRIORITY': priorityOfWorkTask
                                                                }
                                                            }
                                                        }
                                                    } else {
                                                        if (list.PM_LIST_ID == result[i]['PM_LIST_ID']) {
                                                            pmListData[index]['PLANNER_PRIORITY'] = priorityOfWorkTask
                                                        }
                                                    }
                                                })
                                                pmListData = [...pmListData, ...towerListData]
                                                workTaskPriority.push({ ...result[i], priorityOfWorkTask, diffInDays });
                                            }
                                            logger.debug("Getting allPMList sites which are not completedwith dueDate:" + workTaskPriority);
                                            callback();
                                        }
                                    });
                                } else {
                                    callback()
                                }
                            }
                        });
                    }
                }
            });
        },
        (callback) => {

            let query = queryFactory.fetchQuery('getPMListYears');
            oraUtil.execute(query, {}, function (err, result) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error retriving PMLists Years");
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
                    callback();
                }
            });
        },
            (callback) => {
                if (config.PMList.erpesajob === "Yes" && year && subMarket) {
                    let query = queryFactory.fetchQuery('getSyncScheduleMgr');
                    oraUtil.execute(query, { year, market: subMarket.toLowerCase() }, function (err, result) {
                        if (err) {
                            err = new error("500", "Internal Server Error", "Error retriving PMLists Years");
                            logger.debug("Error in retriving PMList Years: " + err);
                            responseArr.push(err);
                            output.errors = responseArr;
                            callback(err);
                        }
                        else {
                            if (result.length > 0) {
                             result.map(sync=>{
                                sync.MANAGER_ID && !sync.FE_ID && enable_sync_icon.push(sync.MANAGER_ID)
                                sync.FE_ID && enable_sync_icon.push(sync.FE_ID)
                             })
                             enable_sync_icon = [... new Set(enable_sync_icon)]
                            } else {
                                enable_sync_icon = []
                            }
                            callback();
                        }
                    });
                } else {
                    callback()
                }
            }
        ], (err, result) => {
            if (err) {
                output.errors = responseArr;
                res.status(err.status).json(output);
                return next();
            } else {
                output.pmListDetails = { pmListData, pmRefList, pmFilterMap, vendorActionButtonPmlists, pmListYears, FeandMgrs, pmListItemsStatusCount, erp_flag, esa_flag,enable_sync_icon, erp_banner,banner_message };
                if (workTaskPriority) {
                    output.pmListDetails.workTaskPriority = workTaskPriority;
                }
                res.status(200).json(output);
                return next();
            }
        });
    },

    managerNotify: async function (req, res, next) {
        const mgrid = req.query.mgr_id;
        const feid = req.query.fe_id
        let output = {}

        if (_.isEmpty(mgrid) && _.isEmpty(feid) || mgrid == 'undefined' && feid == 'undefined' || mgrid == 'null' && feid == 'null') {
            let err = new error(400, "Bad Request", "user id is mandatory")
            output.errors = [err]
            return res.status(400).json(output)
        }
        let params = mgrid ? { mgrid: mgrid } : { feid: feid }
        const query = mgrid ? queryFactory.fetchQuery('getPmListForManager') : queryFactory.fetchQuery('getPmListForFE')
        try {
            await oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    logger.error(`Error in retrieving PMLists for the manager : ${mgrid}. Error : ${err}`);
                    err = new error("500", "Internal Server Error", `Error in retrieving PMLists for the manager : ${mgrid}. Error : ${err}`);
                    output.errors = [err]
                    return res.status(500).json(output);
                }
                else {
                    logger.info(`Successfully retrieved all PM List for the manager: ${mgrid}`)
                    let pmArray = new pmListForManager(result);
                    orderCategory =['PMs actions to review / approve', 'PM Draft to review and approve', 'Vendor submitted bulk PO request to review / approve']
                    pmList = pmArray.sort((a,b) => orderCategory.indexOf(a.notify_category) - orderCategory.indexOf(b.notify_category)).reduce(function (acc, res) {
                        acc[res.notify_category] = acc[res.notify_category] || []
                        acc[res.notify_category].push(res)
                        return acc
                    }, Object.create(null));
                    for (const [key, value] of Object.entries(pmList)) {
                        if (key == 'PMs actions to review / approve')
                            pmList['PMs actions to review / approve'] = pmList['PMs actions to review / approve'].sort((a, b) => (a.status_count > b.status_count ? -1 : 1))
                        else if(key == 'Vendor submitted bulk PO request to review / approve')
                            pmList['Vendor submitted bulk PO request to review / approve'] = pmList['Vendor submitted bulk PO request to review / approve'].sort((a, b) => (a.created_date > b.created_date ? -1 : 1))
                    }
                    let json={ response: { count: pmArray.length, pmList } }
                    return res.status(200).json(json);
                }
            });
        } catch (err) {
            logger.info(`Error retrieving PMLists for the manager : ${mgrid}. Error : ${err}`);
            err = new error("500", "Internal Server Error", `Error retrieving PMLists for the manager : ${mgrid}. Error : ${err}`);
            output.errors = [err]
            return res.status(500).json(output);
        }
    },

    getPmListForDraftReview: async function (req, res, next) {
        let mgrId = req.params.userId
        let output = {}

        if (_.isEmpty(mgrId) || mgrId == 'undefined' || mgrId == 'null') {
            var err = new error("400", "Bad Request", "Required param User ID cannot be null/undefined");
            output.errors = [err];
            return res.status(400).json(output);
        }

        let params =
        {
            mgrId: mgrId.toLowerCase()
        }
        const query = queryFactory.fetchQuery('getPmListForDraftReview')
        try {
            await oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    logger.error(`Error in retrieving PMLists in Draft Review status for the user : ${mgrId}. Error : ${err}`);
                    err = new error("500", "Internal Server Error", `Error in retrieving PMLists in Draft Review status for the user : ${mgrId}. Error : ${err}`);
                    output.errors = [err]
                    return res.status(500).json(output);
                }
                else {
                    logger.info(`Successfully retrieved all PM List in Draft Review status for the user: ${mgrId}`)
                    return res.status(200).json({ response: { pmListData: result } })
                }
            })
        } catch (error) {
            logger.info(`Error in retrieving PMLists in Draft Review status for the user : ${mgrId}. Error : ${err}`);
            err = new error("500", "Internal Server Error", `Error in retrieving PMLists in Draft Review status for the user : ${mgrId}`);
            output.errors = [err]
            return res.status(500).json(output);
        }
    },

    getPMListIncludedSitesStatusCount: function (req, res, next) {
        logger.info("##IOP## - Getting all PM List Items status count of pmList");
        var query = queryFactory.fetchQuery('getStatusCountForPMListItemsInIOP');
        var responseArr = new Array();
        let itemIds = req.query.pmListIds;
        var output = {};
        var params = {};

        if (_.isEmpty(itemIds) || itemIds == 'undefined' || itemIds == 'null') {
            var err = new error("400", "Bad Request", "Required param PM List ItemId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        itemIds = itemIds.split(',');
        params = itemIds;
        for (let i = 0; i < itemIds.length; i++)
            query += (i > 0) ? ", :" + i : ":" + i;
        query += ") and INCLUDED_IN_PMLIST='Y' GROUP BY PM_LIST_ID,INCLUDED_IN_PMLIST";
        params = itemIds;

        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error retriving PMLists sites count");
                logger.debug("Error in retriving PMLists sites count: " + err);
                responseArr.push(err);
                output.Error = responseArr;
                res.status(500).json(output);
            }
            else {
                var pmListItems = [];
                for (var i = 0; i < result.length; i++) {
                    pmListItems.push(result[i]);
                }
                logger.debug("Getting all PM List Items status Count IOP:" + pmListItems);
                res.status(200).json({ listItems: pmListItems });
            }
        });
    },

    getAssociatedSitesToAddNewSites: function (req, res, next) {
        logger.info("Getting all associated PMListsItems for PMlist");
        let resArray = new Array();
        let subMarket = req.query.subMarket;
        let market = req.query.market;
        let year = req.query.year;
        let mgrId = req.query.mgrId;
        let typeId = req.query.typeId;
        let pmListId = req.query.pmListId;
        let vendorId = req.query.vendorId;
        let frequency = req.query.frequency;
        let etype = req.query.pmType ? req.query.pmType : null;
        let location = req.query.location ? req.query.location : null;
        // switch type is not yet defined. After adding it in the opsTracker API call replace 'custom_switchEquipment' below with the reuired value
        (location && location == 'SITE') ? location = 'custom_siteEquipment' : ((location && location == 'SWITCH') ? location = 'custom_switchEquipment' : location = null);

        var output = {};

        let [pmListItemData, allSiteData, decommissionedCount, opsTrackerTotalCount, pmTypeItemId] = [[], {}, 0, 0, null];

        if (_.isEmpty(subMarket) || subMarket == 'undefined' || subMarket == 'null') {
            var err = new error("400", "Bad Request", "Required param sub market cannot be null/undefined");
            output.errors = err;
            return res.status(400).json(output);
        } else {
            subMarket = subMarket.toUpperCase()
        }

        if (_.isEmpty(market) || market == 'undefined' || market == 'null') {
            var err = new error("400", "Bad Request", "Required param market cannot be null/undefined");
            output.errors = err;
            return res.status(400).json(output);
        } else {
            market = market.toUpperCase()
        }

        if (_.isEmpty(year) || year == 'undefined' || year == 'null') {
            var err = new error("400", "Bad Request", "Required param year cannot be null/undefined");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (_.isEmpty(pmListId) || pmListId == 'undefined' || pmListId == 'null') {
            var err = new error("400", "Bad Request", "Required param pmListId cannot be null/undefined");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (_.isEmpty(typeId) || typeId == 'undefined' || typeId == 'null') {
            var err = new error("400", "Bad Request", "Required param typeId cannot be null/undefined");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (_.isEmpty(vendorId) || vendorId == 'undefined' || vendorId == 'null') {
            var err = new error("400", "Bad Request", "Required param vendorId cannot be null/undefined");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (_.isEmpty(mgrId) || mgrId == 'undefined' || mgrId == 'null') {
            var err = new error("400", "Bad Request", "Required param mgrId cannot be null/undefined");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (_.isEmpty(frequency) || frequency == 'undefined' || frequency == 'null') {
            var err = new error("400", "Bad Request", "Required param frequency cannot be null/undefined");
            output.errors = err;
            return res.status(400).json(output);
        }

        if (_.isEmpty(etype) || etype == 'undefined' || etype == 'null') {
            var err = new error("400", "Bad Request", "Required field PMType cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            etype = etype.toUpperCase();
            if (etype == 'GENERATOR') {
                pmTypeItemId = 'EXP-GNRTRS-CELL'
            }
            if (etype == 'HVAC') {
                pmTypeItemId = 'EXP-HVAC-MAIN-CELL'
            }

            if (pmTypeItemId == null) {
                let pm = pmPOTypeRefData.find(i => i.PM_TYPE_ID == typeId);
                pmTypeItemId = pm ? pm.PO_ITEM_ID : null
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
        mgrId = mgrId.toLowerCase()
        let lastCompletedSites = {}

        async.series([
            (callback) => {
                logger.info("Getting all PM List Last Completed date data");
                let query = queryFactory.fetchQuery('getLastPMDateSites');
                let output = {};
                let params = { submarket: subMarket.toUpperCase(), pmTypeItemId };

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.info(" No po bussiness info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned PMReference field values");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                    else {
                        lastCompletedSites = {};
                        for (var i = 0; i < result.length; i++) {
                            lastCompletedSites[result[i]['PM_ITEM_UNID']] = result[i];
                        }
                        logger.info("Getting all PM Completed Values:" + lastCompletedSites.length + 'items');
                        callback();
                    }
                }, { maxRows: 10000 });
            },
            (callback) => {
                logger.info("Getting all PM List info to get year");
                let query = queryFactory.fetchQuery('getPMlistData').split('and')[0];
                let output = {};
                let params = { pmListId };

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.info(" No pmList info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned pmList field values");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                    else {
                        for (var i = 0; i < result.length; i++) {
                            year = result[i]['PM_LIST_YEAR'];
                        }
                        logger.info("Added year values:" + year);
                        callback();
                    }
                });
            },
            (callback) => {
               
                let url = config.opsTrackerService.url;
                let args = {
                    parameters: {
                        api_recordtype: location,
                        market, subMarket, mgrId, etype
                    },
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                if(config.replaceOPSAPITOIOP === 'Y'){
                    url= config.iopServiceUrl + `/sitenest/iop/api/opsinv/equipmentInfo/${etype}`
                    args.parameters = { area:market, region: subMarket, mgr_id: mgrId }
                }
                restClient.get(url, args, function (data, response) {
                    if (data && data.data && data.data.listitems && data.data.listitems.length >= 0) {
                        allSiteData = {}
                        logger.info('##opstracker response##')
                        let siteMapData = JSON.parse(JSON.stringify(data.data));
                        opsTrackerTotalCount = siteMapData.listcount;
                        decommissionedCount = 0;
                        siteMapData.listitems.forEach(item => {
                            let lastCompletedDate = lastCompletedSites[item.meta_universalid] || null;
                            if (lastCompletedDate) {
                                lastCompletedDate = lastCompletedDate.LAST_COMPLETED_DATE
                            }
                            item = { ...item, lastCompletedDate }
                            if ((item.site_status).toLowerCase() !== 'decommissioned') {
                                if (allSiteData[item.meta_universalid]) {
                                    logger.info('Duplicate unid', item.meta_universalid);
                                    logger.debug(`Duplicate Unid found under ${mgrId} => ${item.meta_universalid} `);
                                }
                               
                                if (item.equipmentinfo && item.equipmentinfo.length > 0) {
                                    
                                    item.equipmentinfo = item.equipmentinfo.sort((a, b) => b.unit_size * 1 - a.unit_size * 1)
                                }
                                
                                allSiteData[item.meta_universalid] = {
                                    "PM_LIST_NAME": null,
                                    "PM_LIST_ID": null,
                                    "PO_NUM": null,
                                    "PO_STATUS": null,
                                    "PM_LIST_STATUS": null,
                                    "MANAGER_ID": item.manager_id,
                                    "PM_LOCATION_NAME": item.site_name, // in response send <id>^<name>
                                    "PM_SITE_ID": item.site_id,
                                    "PS_LOCATION_ID": item.ps_loc,
                                    "LOCUS_ID": item.locus_id,
                                    "MDG_ID": item.mdg_id,
                                    "INCLUDED_IN_PMLIST": "N",
                                    "PM_LOCATION_STATUS": item.site_status,
                                    "PM_ITEM_STATUS": null,
                                    "PM_LIST_ITEM_ID": null,
                                    "PM_LOCATION_UNID": item.meta_universalid,
                                    "PM_LOCATIONGRP": null,
                                    "SWITCH_NAME": item.switch,
                                    "LOCATION_MANAGER": item.manager_name,
                                    "FIELDENGINEER": item.tech_name,
                                    "PM_COST": null,
                                    "PM_ITEM_START_DATE": null,
                                    "PM_ITEM_DUE_DATE": null,
                                    "PM_ITEM_COMPLETED_DATE": null,
                                    "COMPLETED_BY": null,
                                    "DEFAULT_PM_VENDOR_ID": item.vendorassignments.length ? item.vendorassignments[0]['vendor_id'] : null,
                                    "DEFAULT_PM_VENDOR_NAME": item.vendorassignments.length ? item.vendorassignments[0]['vendor_name'] : null,
                                    "LAST_UPDATED_BY": null,
                                    "LAST_UPDATED_DATE": null,
                                    "LOCATION_MANAGER_ID": item.manager_id,
                                    "FIELDENGINEER_ID": item.tech_id,
                                    "PM_EQUIPMENT_MAKER": (item.equipmentinfo && item.equipmentinfo.length) ? item.equipmentinfo[0]['manufacturer'] : null,
                                    "EQUIPMENT_UNIT_SIZE": (item.equipmentinfo && item.equipmentinfo.length) ? item.equipmentinfo[0]['unit_size'] || null : null,
                                    "PM_EQUIPMENTS_COUNT": (item.equipmentinfo && item.equipmentinfo.length) ? item.equipmentinfo.length : 0,
                                    "PM_LOCATION_ONAIR_DATE": item.soa,
                                    "PM_ITEM_ACTION": null,
                                    'EQUIPMENT_INFO': item.equipmentinfo || null,
                                    "PM_LOCATION_CALLOUTZONE": item.site_callout_zone,
                                    "LOCATION_PRIORITY": (item.site_priority + '' == '3') ? 'LOW' : (item.site_priority + '' == '2') ? 'MEDIUM' : (item.site_priority + '' == '1') ? 'HIGH' : '', // in response send HIGH/MEDIUM/LOW
                                    "EQUIPMENT_STATUS": (item.equipmentinfo && item.equipmentinfo.length) ? (item.equipmentinfo[0]['gen_status'] + '' == '-1') ? 'OPERATIONAL' : (item.equipmentinfo[0]['gen_status'] + '' == '1') ? 'NON OPERATIONAL' : '' : null, // in response send equipmentStatus
                                    "SITE_TYPE": item.site_type || null,
                                    "LAST_COMPLETED_DATE": item.lastCompletedDate,
                                    "COMPANY_CODE": item.company_code
                                }
                            } else {
                                decommissionedCount += 1;
                            }
                        })                        
                        logger.info(decommissionedCount)
                        callback()
                    } else {
                        logger.info(" No data found for Site/Switch List ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned Site/Switch values");
                        output.errors = err;
                        callback(err)
                    }
                }, function (err) {
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the Site/Switch List");
                    output.errors = err;
                    callback(err1)
                });
            },
            (callback) => {
                logger.info("Getting all PM Agent users");
                let query = queryFactory.fetchQuery('getAssociatedSitesToAddNewSites');
                let output = {};
                let params = { market, subMarket, vendorId, frequency, year, typeId, mgrId };

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.info(" No po bussiness info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned PMReference field values");
                        output.errors = err;
                        callback(err);
                    }
                    else {
                        pmListItemData = {};
                        let currentPMListSites = [];
                        let associatedPMlistSites = [];
                        let currentPMlistIncludedSites = [];
                        let cnt = 0;
                       
                        for (var i = 0; i < result.length; i++) {
                            let lastPMCompletedDate = lastCompletedSites[result[i]['PM_LOCATION_UNID']] || null;
                            if (lastPMCompletedDate) {
                                lastPMCompletedDate = lastPMCompletedDate.LAST_COMPLETED_DATE
                            }
                            result[i] = { ...result[i], "LAST_COMPLETED_DATE": lastPMCompletedDate, "SITE_TYPE": null }

                            if (allSiteData[result[i]['PM_LOCATION_UNID']]) {
                                result[i]["FIELDENGINEER"] = allSiteData[result[i]['PM_LOCATION_UNID']]['FIELDENGINEER'] || result[i]["FIELDENGINEER"];
                                result[i]["FIELDENGINEER_ID"] = allSiteData[result[i]['PM_LOCATION_UNID']]['FIELDENGINEER_ID'] || result[i]["FIELDENGINEER_ID"];
                                result[i]["MDG_ID"] = allSiteData[result[i]['PM_LOCATION_UNID']]['MDG_ID'] || result[i]["MDG_ID"];

                                result[i]["SITE_TYPE"] = allSiteData[result[i]['PM_LOCATION_UNID']]['SITE_TYPE'] || null;
                                result[i]["PM_EQUIPMENTS_COUNT"] = allSiteData[result[i]['PM_LOCATION_UNID']]['EQUIPMENT_INFO']?allSiteData[result[i]['PM_LOCATION_UNID']]['EQUIPMENT_INFO'].length:0;
                                result[i]["EQUIPMENT_UNIT_SIZE"] = '';
                                if (etype == 'HVAC' && allSiteData[result[i]['PM_LOCATION_UNID']] && allSiteData[result[i]['PM_LOCATION_UNID']]['EQUIPMENT_INFO'] && allSiteData[result[i]['PM_LOCATION_UNID']]['EQUIPMENT_INFO'].length > 0) {
                                    result[i]["EQUIPMENT_UNIT_SIZE"] = 0;
                                    for (var ind = 0; ind < allSiteData[result[i]['PM_LOCATION_UNID']]['EQUIPMENT_INFO'].length; ind++) {
                                        let ei = allSiteData[result[i]['PM_LOCATION_UNID']]['EQUIPMENT_INFO'][ind];
                                        result[i].PM_EQUIPMENT_MAKER = result[i].PM_EQUIPMENT_MAKER || ''
                                        if (ei.manufacturer.toUpperCase() == result[i].PM_EQUIPMENT_MAKER.toUpperCase()) {
                                            result[i]["EQUIPMENT_UNIT_SIZE"] = ei.unit_size;
                                            break;
                                        }
                                    }

                                    result[i]["PM_EQUIPMENTS_COUNT"] = allSiteData[result[i]['PM_LOCATION_UNID']]['EQUIPMENT_INFO'].length;
                                }
                                result[i]["EQUIPMENT_INFO"] = allSiteData[result[i]['PM_LOCATION_UNID']]['EQUIPMENT_INFO'];
                            } else {
                                cnt += 1;
                                result[i]["PM_EQUIPMENTS_COUNT"] = 0;
                                result[i]["EQUIPMENT_UNIT_SIZE"] = '';
                                result[i]["EQUIPMENT_INFO"] = []
                            }

                            if (allSiteData[result[i]['PM_LOCATION_UNID']]) { //if site matched the value from query ..delete from opstracker list
                                delete allSiteData[result[i]['PM_LOCATION_UNID']];
                            }
                            if (result[i]['PM_LIST_ID'] == pmListId * 1) { //if pmListId matched
                                if (result[i]['INCLUDED_IN_PMLIST'] == 'N') {
                                    result[i].PO_NUM = null;
                                    currentPMListSites.push(result[i]) //if included_in_pmList='N'
                                } else {
                                    currentPMlistIncludedSites.push(result[i])
                                }
                            } else {
                                if (result[i]['INCLUDED_IN_PMLIST'] == 'Y' && (result[i]['PM_ITEM_STATUS'] == 'PENDING' ||  result[i]['PM_ITEM_STATUS'] == 'CANCELLED')) { // if pmListId not matchd
                                    associatedPMlistSites.push(result[i])
                                } else {
                                    currentPMlistIncludedSites.push(result[i])
                                }
                            }
                        }
                        pmListItemData['associateSites'] = [];
                        pmListItemData['newSites'] = [];
                        let allSites = config.PMList.erpjob == "Y" ? Object.values(allSiteData).filter(i =>i.MDG_ID && i.COMPANY_CODE && i.MDG_ID !== "" && i.COMPANY_CODE !== "") : Object.values(allSiteData)
                        
                        pmListItemData['associateSites'] = pmListItemData['associateSites'].concat(currentPMListSites);
                        pmListItemData['associateSites'] = pmListItemData['associateSites'].concat(associatedPMlistSites);
                        pmListItemData['associateSites'] = config.PMList.erpjob == "Y" ? pmListItemData['associateSites'].filter(i =>i.MDG_ID && i.COMPANY_CODE && i.MDG_ID !== "" && i.COMPANY_CODE !== "") : pmListItemData['associateSites']
                        pmListItemData['newSites'] = pmListItemData['newSites'].concat(allSites);
                        pmListItemData['associateSitesLength'] = pmListItemData['associateSites'].length;
                        pmListItemData['newSitesLength'] = pmListItemData['newSites'].length;
                        pmListItemData['currentPMlistIncludedSitesCount'] = currentPMlistIncludedSites.length;
                        pmListItemData['decommissionedCount'] = decommissionedCount;
                        pmListItemData['opsTrackerTotalCount'] = opsTrackerTotalCount;
                        pmListItemData['isTotalSitesCountMatched'] = (opsTrackerTotalCount == (decommissionedCount + currentPMlistIncludedSites.length + pmListItemData['newSites'].length + pmListItemData['associateSites'].length));
                        // pmListItemData = [...currentPMListSites, ...associatedPMlistSites, ...Object.values(allSiteData)]
                        logger.info("Getting all associated PM ListItemData Values:" + (pmListItemData.associateSites.length + pmListItemData.newSites.length) + 'items');
                        callback();
                    }
                });
            }
        ], (err, result) => {
            if (err) {
                output.errors = err;
                res.status(err.status).json(output);
                return next();
            } else {
                output = { pmListItemData };
                res.status(200).json(output);
                return next();
            }
        });
    },

    getActivityLogs: function (req, res, next) {
        logger.info("## IOP ## - Getting all activityLogs for a PMList");
        let query = queryFactory.fetchQuery('getPMListActivityLog');
        let responseArr = new Array();
        let output = {};
        let pmListId = req.query.pmListId;
        let logId = req.query.logId || null;
        let params = {};

        let [historyData, activityData] = [[], []];

        if (_.isEmpty(pmListId) || pmListId == 'undefined' || pmListId == 'null') {
            var err = new error("400", "Bad Request", "Required param PMList cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        params = { pm_list_id: pmListId }

        async.parallel([(callback) => {
            logger.info("Getting all PM Activity log data fro pmList");

            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    err = new error("400", "Not Found", "PMList activity not found");
                    logger.debug("Error in getting PMList activity: " + err);
                    responseArr.push(err);
                    callback(responseArr);
                }
                else {
                    activityData = [];
                    for (let i = 0; i < result.length; i++) {
                        activityData.push(result[i]);
                    }
                    logger.debug("Getting all PMList Activity data:" + activityData);
                    callback();
                }
            });
        },
        (callback) => {
            logger.info("Getting all PM history log data fro pmList");
            let query = queryFactory.fetchQuery('getPMListHistoryLog');
            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    err = new error("400", "Not Found", "PMList history not found");
                    logger.debug("Error in getting PMList history: " + err);
                    responseArr.push(err);
                    callback(responseArr);
                }
                else {
                    historyData.push(...result);
                    logger.debug("Getting all PMList History:" + historyData);
                    callback();
                }
            });
        },
        (callback) => {
            logger.info("Getting all PM history log data fro pmList");
            let query = queryFactory.fetchQuery('getPMListHistoryLogForList');
            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    err = new error("400", "Not Found", "PMList history not found");
                    logger.debug("Error in getting PMList history: " + err);
                    responseArr.push(err);
                    callback(responseArr);
                }
                else {
                   historyData.push(...result);                    
                    logger.debug("Getting all PMList History:" + historyData);
                    callback();
                }
            });
        },
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ errors: err });
            } else {
                return res.status(200).json({ historyData, activityData })
            }
        });
    },

    getMismatchedSiteToSyncup: function (req, res, next) {
        logger.info("## IOP ## - Getting all mismatched sites for a manager and equipment availability info");
        let query = queryFactory.fetchQuery('getPoBuSitesWithCompanyCodes');
        let responseArr = new Array();
        let output = {};
        let mgrId = req.query.mgrId;
        let bu = req.query.poBu || null;
        let year = req.query.year || null;
        let market = req.query.market || null;
        let submarket = req.query.submarket || null;
        let params = {};

        if (_.isEmpty(mgrId) || mgrId == 'undefined' || mgrId == 'null') {
            var err = new error("400", "Bad Request", "Required param PMList cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(bu) || bu == 'undefined' || bu == 'null') {
            var err = new error("400", "Bad Request", "Required param BU cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(market) || market == 'undefined' || market == 'null') {
            var err = new error("400", "Bad Request", "Required param market cannot be null/undefined");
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
        params = { mgrId, year };

        if (year) {
            year = year * 1;
            if (!(year > 0)) {
                year = new Date().getUTCFullYear()
            }
        } else {
            year = new Date().getUTCFullYear()
        }

        let sitesListMapper = {};
        let mismatchedSitesListMapper = {};
        let tempSitesStatusMapper = {};
        let unavailablePsLocIds = [];

        async.series([(callback) => {
            /**
             * Get siteslist from compna code table
             */
            logger.info("Getting all sites in company_code_ref table");
            let buParams = bu.split(',').map(i => i.trim());
            for (let i = 0; i < buParams.length; i++) {
                query += (i > 0) ? ", :" + i : ":" + i;
            }
            query += ')'

            oraUtil.execute(query, buParams, function (err, result) {
                if (err) {
                    err = new error("400", "Not Found", "Company code Sites info not found");
                    logger.debug("Error in getting company code sites info: " + err);
                    responseArr.push(err);
                    callback(responseArr);
                }
                else {
                    for (let i = 0; i < result.length; i++) {
                        sitesListMapper[result[i]['PS_LOCATION_ID']] = result[i];
                    }
                    logger.info("Getting all po_bu sites data:" + result.length);
                    callback();
                }
            }, { maxRows: 100000 });
        },
        (callback) => {
            /**
             * Get mismatched sites from PMlists
             */
            logger.info("Getting all mismatched sites for mgr");
            query = queryFactory.fetchQuery('getMismatchedSiteToSyncup');
            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    err = new error("400", "Not Found", "Sites info not found");
                    logger.debug("Error in getting sites info: " + err);
                    responseArr.push(err);
                    callback(responseArr);
                }
                else {
                    for (let i = 0; i < result.length; i++) {
                        mismatchedSitesListMapper[result[i]['PM_LOCATION_UNID']] = result[i];
                    }
                    logger.info("Getting all Mismatched sites data:" + result.length, Object.keys(sitesListMapper).length);
                    callback();
                }
            });
        },
        (callback) => {
            /**
             * Get sites from opstracker API
             * if opstracker site is not present in cmpny code ref table, add in tempSites object
             */
            let location = 'SITE';
            (location && location == 'SITE') ? location = 'custom_siteEquipment' : ((location && location == 'SWITCH') ? location = 'custom_switchEquipment' : location = null);
            let url = config.opsTrackerService.url;
            let args = {
                parameters: {
                    api_recordtype: location,
                    market, submarket, mgrid: mgrId, etype: 'HVAC'
                },
                headers: {
                    "Accept": "application/json",
                    "Authorization": config.app.authHeader,
                    "Content-Type": "application/json"
                }
            };
            if(config.replaceOPSAPITOIOP === 'Y'){
                url= config.iopServiceUrl + `/sitenest/iop/api/opsinv/equipmentInfo/HVAC`
                args.parameters = { area: market, region: submarket, mgr_id: mgrId }
            }
            logger.info(url, args)

            restClient.get(url, args, function (data, response) {
                if (data && data.data && data.data.listitems && data.data.listitems.length > 0) {
                    tempSitesStatusMapper = {};
                    let list = JSON.parse(JSON.stringify(data.data));
                    list = list.listitems;

                    list.forEach(site => {
                        site['ps_loc'] = site['ps_loc'] * 1 || '';
                        site['ps_loc'] += '';
                        if (!sitesListMapper[site['ps_loc']]) {
                            tempSitesStatusMapper[site['meta_universalid']] = { 'opstrackerInfo': site };
                            if (site['ps_loc']) {
                                unavailablePsLocIds.push(site['ps_loc']);
                            }
                        }
                        if (mismatchedSitesListMapper[site['meta_universalid']]) {
                            if (site['ps_loc'] != mismatchedSitesListMapper[site['meta_universalid']]['PS_LOCATION_ID']) { //|| !sitesListMapper[site['ps_loc']]
                                if (tempSitesStatusMapper[site['meta_universalid']]) {
                                    if ('opstrackerInfo' in tempSitesStatusMapper[site['meta_universalid']]) {
                                        tempSitesStatusMapper[site['meta_universalid']]['pmListSite'] = mismatchedSitesListMapper[site['meta_universalid']];
                                        tempSitesStatusMapper[site['meta_universalid']]['companySite'] = { ...sitesListMapper[site['ps_loc']] };
                                    } else {
                                        tempSitesStatusMapper[site['meta_universalid']] = {
                                            'opstrackerInfo': site,
                                            'pmListSite': mismatchedSitesListMapper[site['meta_universalid']], 'companySite': { ...sitesListMapper[site['ps_loc']] }
                                        };
                                    }
                                } else {
                                    tempSitesStatusMapper[site['meta_universalid']] = {
                                        'opstrackerInfo': site,
                                        'pmListSite': mismatchedSitesListMapper[site['meta_universalid']], 'companySite': { ...sitesListMapper[site['ps_loc']] }
                                    };
                                }
                            }
                        }
                    })
                    sitesListMapper = tempSitesStatusMapper;
                    callback()
                } else {
                    logger.info(" No data found for Site/Switch List ");
                    let err = new error('500', 'Internal Server Error', "Server has not returned Site/Switch values");
                    responseArr.push(err);
                    callback(responseArr);
                }
            }, function (err) {
                let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the Site/Switch List");
                responseArr.push(err1);
                callback(responseArr);
            });
        },
        (callback) => {
            /**
             * Get unavailablePsLocIds siteslist from compnay code table
             */
            if (unavailablePsLocIds.length == 0) {
                unavailablePsLocIds = [''];
            }

            logger.info("Getting unavailablePsLocIds sites in company_code_ref table");
            query = queryFactory.fetchQuery('getPoBuSitesWithCompanyCodes');
            query = query.replace('current_pobu', 'ps_location_id')
            for (let i = 0; i < unavailablePsLocIds.length; i++) {
                query += (i > 0) ? ", :" + i : ":" + i;
            }
            query += ')'

            oraUtil.execute(query, unavailablePsLocIds, function (err, result) {
                if (err) {
                    err = new error("400", "Not Found", "Company code Sites info not found");
                    logger.debug("Error in getting company code sites info: " + err);
                    responseArr.push(err);
                    callback(responseArr);
                }
                else {
                    output['unavailableCompanyCodeSitesData'] = result;
                    logger.info("Getting unavailablePsLocIds po_bu sites data:" + result.length);
                    callback();
                }
            }, { maxRows: 100000 });
        },
        (callback) => {
            logger.info("Getting equipment availablity info from unids");
            query = queryFactory.fetchQuery('getSiteEquipmentStatusInfo');
            let unids = Object.keys(tempSitesStatusMapper);

            if (unids.length > 0) {
                params = unids;
                for (let i = 0; i < params.length; i++)
                    query += (i > 0) ? ", :" + i : ":" + i;
                query += ")";

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("400", "Not Found", "Equipment info not found");
                        logger.debug("Error in getting Equipment info: " + err);
                        responseArr.push(err);
                        callback(responseArr);
                    }
                    else {
                        let equipmentInfo = [];
                        logger.info("Getting equipments info", result.length)
                        for (let i = 0; i < result.length; i++) {
                            if (tempSitesStatusMapper[result[i]['SITE_UNID']]) {
                                logger.info(result[i]['SITE_UNID'])
                                tempSitesStatusMapper[result[i]['SITE_UNID']]['EQUIPMENTS_LIST'] ?
                                    tempSitesStatusMapper[result[i]['SITE_UNID']]['EQUIPMENTS_LIST'].push(result[i]['EQUIPMENT_TYPE']) :
                                    tempSitesStatusMapper[result[i]['SITE_UNID']]['EQUIPMENTS_LIST'] = [result[i]['EQUIPMENT_TYPE']]
                            }
                        }
                        output['sitesList'] = Object.values(tempSitesStatusMapper);
                        output['unavailablePsLocIds'] = unavailablePsLocIds;
                        logger.debug("Getting all Equipment info:" + output['sitesList'].length);

                        callback();
                    }
                });
            } else {
                callback()
            }
        }
        ], function (err, result) {
            /**
             * unavailableCompanyCodeSitesData => site is not available in PS, but available in opstracker
             * 
             * sitesList => list of mismatched sites...
             * sitesList.opstrackerInfo =>site is not available in PS, but available in opstracker or site is availble as mimsatched in PMLists
             * sitesList.pmListSite =>site is availble as mimsatched in PMLists
             * siteList.EQUIPMENTS_LIST => site_equimment_info i.e gives GEN/HVAC availablity
             */
            if (err) {
                logger.error(err);
                res.status(500).json({ errors: err });
            } else {
                return res.status(200).json({ output })
            }
        });
    },

    syncMismatchedSites: function (req, res, next) {
        logger.info("##IOP## - Syncing mismatched sites");
        let query = queryFactory.fetchQuery('syncMismatchedSites');
        let responseArr = new Array();
        let output = {};
        let params = {};
        let resArray = new Array();

        logger.info(req.body.data.length)

        if (_.isEmpty(req.body) || req.body == 'undefined' || !(req.body.data && req.body.data.length > 0)) {
            var err = new error("400", "Bad Request", "data cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }


        let updatedSitesData = req.body.data;

        params = {
            PS_LOCATION_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PS_LOCATION_ID) },
            LOCATION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LOCATION_UNID) },
            SITE_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.SITE_ID) },
            LAST_UPDATED_BY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.LAST_UPDATED_BY) },
            LOCATION_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.LOCATION_NAME) },

            COMPANY_CODE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.COMPANY_CODE) },
            "ITEMCOUNT": updatedSitesData.length,
            "RESULT_MSG": { dir: oracledb.BIND_OUT, type: oracledb.STRING }
        }

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (outbinds && outbinds['RESULT_MSG'] == 'FAILED') {
                err = new error("400", "Something went wrong while syncing mismatched sites", "Please check your body data");
                logger.debug("Error in syncing mismatched sites: " + err);
                output.errors = err;
                res.status(400).json(output);
            }
            else {
                res.status(200).json(outbinds);
            }
        }, { rollbackNeeded: true });
    },

    addOrMoveSites: function (req, res, next) {
        logger.info("##IOP## - add/Move sites to PMlist");
        let query = queryFactory.fetchQuery('addOrMoveSites');
        let responseArr = new Array();
        let output = {};
        let params = {};
        let resArray = new Array();
        var self=this;
        logger.info(req.body.data.length)
        let erpFreezeDate = new Date(config.PMList.erpFreezeDate);
        let currentDate = new Date();
        if(config.PMList.erpesajob == 'No' && currentDate.getTime() >= erpFreezeDate.getTime() ) {
            var err = new error(400, "Bad Request", iopBannerScreens);
            logger.info("Rejecting adding sites because of ESA Freeze Date");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output); 
        }
        else{
            if (_.isEmpty(req.body) || req.body == 'undefined' || !(req.body.data && req.body.data.length > 0)) {
            var err = new error("400", "Bad Request", "data cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let updatedSitesData = req.body.data;
        let pmlistid=updatedSitesData.map(item=>item.PM_LIST_ID_NEW);
        let oldpmlistids=updatedSitesData.map(item=>item.PM_LIST_ID_OLD);
        let pmitemstatus=updatedSitesData.map(item=>item.PM_ITEM_STATUS);
        let buyer_id = updatedSitesData.find(item=>item.BUYER_ID) && updatedSitesData.find(item=>item.BUYER_ID).BUYER_ID;
        let pmlistids=[...new Set(pmlistid)];
        let sitesWithNoDueDate =  updatedSitesData.filter(item =>!(item.PM_ITEM_DUE_DATE || !_.isEmpty(item.PM_ITEM_DUE_DATE)) && !item.DEFAULT_DUEDATE) || []
        if(sitesWithNoDueDate.length > 0){
            var err = new error("400", "Bad Request", "Due date cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
async.series([
    (callback)=>{
        params = {
            PM_LIST_ID_NEW: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LIST_ID_NEW) },
            PM_LIST_ID_OLD: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LIST_ID_OLD) },
            PM_LIST_ITEM_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LIST_ITEM_ID) },
            PO_NUM: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PO_NUM) },
            PM_LOCATION_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LOCATION_NAME) },
            PM_LOCATION_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LOCATION_STATUS) },
            PM_LOCATION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LOCATION_UNID) },
            PS_LOCATION_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PS_LOCATION_ID) },
            PM_LOCATIONGRP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LOCATIONGRP) },
            PM_EQUIPMENT_MAKER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_EQUIPMENT_MAKER) },
            PM_LOCATION_CALLOUTZONE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LOCATION_CALLOUTZONE) },
            PM_LOCATION_ONAIR_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_LOCATION_ONAIR_DATE) },
            SWITCH_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.SWITCH_NAME) },
            LOCATION_MANAGER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.LOCATION_MANAGER) },
            LOCATION_MANAGER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.LOCATION_MANAGER_ID) },
            FIELDENGINEER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.FIELDENGINEER) },
            FIELDENGINEER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.FIELDENGINEER_ID) },
            PM_COST: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_COST) },
            PM_ITEM_START_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_ITEM_START_DATE) },
            PM_ITEM_DUE_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item =>! _.isEmpty(item.PM_ITEM_DUE_DATE) && item.PM_ITEM_DUE_DATE ? item.PM_ITEM_DUE_DATE : item.DEFAULT_DUEDATE) },
            DEFAULT_DUEDATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.DEFAULT_DUEDATE) },
            PM_INTERVAL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_INTERVAL) },
            LAST_PM_COMPLETEDDATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_ITEM_COMPLETED_DATE) },
            PM_ITEM_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PM_ITEM_STATUS) },
            DEFAULT_PM_VENDOR_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.DEFAULT_PM_VENDOR_ID) },
            DEFAULT_PM_VENDOR_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.DEFAULT_PM_VENDOR_NAME) },
            INCLUDED_IN_PMLIST: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.INCLUDED_IN_PMLIST) },
            PM_ITEM_ACTION: {
                type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => {
                    if (item.PO_NUM) {
                        return item.PM_ITEM_ACTION || (item.PM_LIST_ID_OLD ? 'MOVE_SITE' : 'ADD_SITE')
                    } else {
                        return item.PM_ITEM_ACTION
                    }
                })
            },
            LAST_UPDATED_BY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.LAST_UPDATED_BY) },
            LOCATION_PRIORITY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.LOCATION_PRIORITY) },
            EQUIPMENT_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.EQUIPMENT_STATUS) },
            COMPANY_CODE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.COMPANY_CODE || null) },
            MDG_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.MDG_ID || null) },
            LOCUS_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.LOCUS_ID || null) },
            LINE_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.LINE_ID || null) },
            PO_LINE_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: updatedSitesData.map(item => item.PO_LINE_ID || null) },
            "ITEMCOUNT": updatedSitesData.length,
            "RESULT_MSG": { dir: oracledb.BIND_OUT, type: oracledb.STRING }
        }

        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (outbinds['RESULT_MSG'] == 'FAILED') {
                err = new error("400", "Something went wrong while add/moving sites", "Please check your body data");
                logger.debug("Error in adding or moving sites: " + err);
                output.errors = err;
                res.status(400).json(output);
            }
            else {
                output['outBinds']=outbinds;
                //res.status(200).json(outbinds);
                callback();
            }
        }, {  autoCommit: true, rollbackNeeded: true });
    },
    (callback)=>{
        let oldIds = []
        if (config.PMList.erpjob === "Y") {
            if (config.PMList?.erpesajob === "Yes") {
                for(let i = 0;i < oldpmlistids.length; i++){
                    if(oldpmlistids[i] != null){
                        if(!(pmitemstatus[i].includes('CANCEL'))){
                            oldIds.push(oldpmlistids[i])
                        }
                    }
                }
            oldIds = [...new Set(oldIds)];
                if(oldIds.length > 0){
                self.updateS4Po(oldIds, buyer_id)
                }

            self.updateS4Po(pmlistids, buyer_id)
            res.status(200).json(output)
        }else{
            self.updateFuzePo(pmlistids, buyer_id);
            res.status(200).json(output)
        }
    }
    }
])   }
    },
getPmlistAndItemsFrom1ERP:function(req,res,next){
    logger.info("getPmlistAndItemsFrom1ERP function invoked");

    let market = req.query.market ? req.query.market : null;
    let subMarket = req.query.submarket ? req.query.submarket : null;
    let managerId = req.query.managerId ? req.query.managerId : null;
  
    let output = {};
    let fuzeData;
    let vendorDetails;
    let managerDetails;
    let datas1;
    let datas2;
    let siteDetails;
    let datas4;
    let self = this;
    let datas3;
    
        if (_.isEmpty(market) || market == 'undefined' || market == 'null') {
            logger.debug("## IOP ## => Required field market cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field market cannot be null/undefined");
            //resArray.push(err);
            output.errors = err;
            return res.status(400).json(output);
        } 

        if (_.isEmpty(subMarket) || subMarket == 'undefined' || subMarket == 'null') {
            logger.debug("## IOP ## => Required field subMarket cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field subMarket cannot be null/undefined");
            //resArray.push(err);
            output.errors = err;
            return res.status(400).json(output);
        } 

        if (_.isEmpty(managerId) || managerId == 'undefined' || managerId == 'null') {
            logger.debug("## IOP ## => Required field managerId cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field managerId cannot be null/undefined");
            //resArray.push(err);
            output.errors = err;
            return res.status(400).json(output);
        } 

        let url=config.erpServiceUrl+`/fuzeRecieve?s4_po_num=${req.body.pmInfo.poNum}`;
        let args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        let pmTypes;
        restClient.get(url, args, function (data, response) {
        fuzeData=data;
        
        //fuzeData[0].BUYER_ID='baglegr'
        //fuzeData[0].VENDOR_ID='5000002301'
        logger.info("## 1erpfuzeReceive ## =>Receiving PO data  :");

            let c=0;
            req.body.vendors.forEach(item=>{
                
                 if(item.mdg_id===fuzeData[0].VENDOR_ID && c===0)
                {                 
                    //datas1=item;
                    vendorDetails=item
                    c++;
                }
               
            })
            if(vendorDetails===undefined){
               
                    logger.info("## Vendor details not present for this ID ");
                
            }
            req.body.feandmgrs.forEach(item=>{
                
                if(item.userid===fuzeData[0].BUYER_ID)
                {
                    managerDetails=item
                }
            })
            if(managerDetails===undefined)
            {
                logger.info("## Manager details not present for this ID ");
            }
        
        pmTypes=fuzeData[0].ITEM_TRANSACTION_DESCRIPTION.includes('HVAC')?'HVAC':'GENERATOR'
        let url3=config.iopProjectServiceUrl+`/vppm/getSiteOrSwitchList?market=${req.query.market}&submarket=${req.query.submarket}&mgrId=${req.query.managerId}&pmType=${pmTypes}&location=SITE`;
        restClient.get(url3, args, function (data3, response) {
        siteDetails=data3.filteredList
        if(fuzeData && vendorDetails && managerDetails && siteDetails)
        {

            // PMListItesm-IOP
            let [PM_LOCATION_NAME_IOP, PM_LOCATION_STATUS, PM_LOCATION_UNID, PS_LOCATION_ID_IOP, PM_EQUIPMENT_MAKER, PM_LOCATION_ONAIR_DATE, PM_LOCATION_CALLOUTZONE,
                SWITCH_NAME, LOCATION_MANAGER, LOCATION_MANAGER_ID, FIELDENGINEER, FIELDENGINEER_ID, PM_COST_IOP, LOCATION_PRIORITY, EQUIPMENT_STATUS, PM_ITEM_START_DATE_IOP,
                PM_ITEM_DUE_DATE_IOP, PM_ITEM_STATUS_IOP, DEFAULT_PM_VENDOR_ID, DEFAULT_PM_VENDOR_NAME,
                INCLUDED_IN_PMLIST, PO_ITEM_ID, DESCRIPTION, TOTAL_COST, SCHEDULED_DATE, PO_ITEM_DESCRIPTION,
                EQUIPMENT_UNID, FIRE_ZONE_SECTOR, INSPECTION_TYPE, COMPANY_CODE, MMID_ITEM, MDG_ID, LOCUS_ID,PM_INTERVAL,DEFAULT_DUEDATE] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [],[],[]]

            // PMListitems - PS
            let [PM_LIST_ID, PM_LOCATION_NAME, PS_LOCATION_ID, PM_ITEM_UNID, PM_COST, PRICE, LINE, EXPENSE_PROJ_ID_PS,
                SCHEDULE, ITEM_LINE_STATUS, LINE_SCH_MATCH_STATUS, PM_LIST_ITEM_UUID, LINE_RECV_STATUS, PM_ITEM_START_DATE, PM_ITEM_DUE_DATE, PM_ITEM_STATUS, UPDATE_ACTION, LAST_UPDATED_BY] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []]

                let pmType='';
                let pmData={}
                let poStatus=''
            for (let i = 0; i < fuzeData.length; i++) {

                pmType=fuzeData[i].ITEM_TRANSACTION_DESCRIPTION.includes('HVAC')?'HVAC PM':'GENERATOR PM'
                poStatus=fuzeData[0].STATUS==='F'?'Fully Approved':fuzeData[0].STATUS==='PA'?'Pending Approval':fuzeData[0].STATUS==='R'?'Reject':null
                pmPOTypeRefData.map(item=>{
                    
                   if( item.PM_TYPE_NAME===pmType){
                       pmData=item
                   }
                })
                    siteDetails.map(item=>{
                        if(item.mdg_id===fuzeData[0].VENDOR_ID)
                        {
                            site=item
                        }
                    })
               
                    let site_priority='';
                    let equipment_status='';
                (site.site_priority + '' == '3') ? site_priority = 'LOW' : (site.site_priority + '' == '2') ? site_priority = 'MEDIUM' : (site.site_priority + '' == '1') ? site_priority = 'HIGH' : site_priority = '';


                (site.equipment_status + '' == '-1') ? equipment_status = 'OPERATIONAL' : (site.equipment_status + '' == '1') ? equipment_status = 'NON OPERATIONAL' : equipment_status = ''


                let manufacturer=site.equipmentinfo.sort((a, b) => b.unit_size - a.unit_size).manufacturer
                //IOP

                PM_LOCATION_NAME_IOP.push(site.site_id+"^"+site.site_name)
                PM_LOCATION_STATUS.push(site.site_status)
                PM_LOCATION_UNID.push(site.meta_universalid)
                PS_LOCATION_ID_IOP.push(site.ps_loc)
                PM_EQUIPMENT_MAKER.push(manufacturer)
                PM_LOCATION_ONAIR_DATE.push(moment(site.soa).format('DD/MM/YYYY'))
                PM_LOCATION_CALLOUTZONE.push(site.site_callout_zone)
                SWITCH_NAME.push(site.switch)
                LOCATION_MANAGER.push(site.manager_name)
                LOCATION_MANAGER_ID.push(site.manager_id)
                FIELDENGINEER.push(site.tech_name)
                FIELDENGINEER_ID.push(site.tech_id.toLowerCase())
                PM_COST_IOP.push(fuzeData[i].PRICE_PER_UNIT.toString())
                LOCATION_PRIORITY.push(site_priority)
                EQUIPMENT_STATUS.push(equipment_status)
                PM_ITEM_START_DATE_IOP.push(moment().format('DD/MM/YYYY'))
                PM_ITEM_DUE_DATE_IOP.push(moment(fuzeData[i].PO_DUE_DATE).format('DD/MM/YYYY'))
                PM_ITEM_STATUS_IOP.push('PENDING')
                DEFAULT_PM_VENDOR_ID.push(null)
                DEFAULT_PM_VENDOR_NAME.push(null)
                INCLUDED_IN_PMLIST.push('Y')
                PO_ITEM_ID.push(pmData.PO_ITEM_ID)
                DESCRIPTION.push(null)
                TOTAL_COST.push(fuzeData[i].PRICE_PER_UNIT.toString())
                SCHEDULED_DATE.push(moment(fuzeData[i].PO_DUE_DATE).format('DD/MM/YYYY'))
                PO_ITEM_DESCRIPTION.push('PM')
                EQUIPMENT_UNID.push(site.meta_universalid)
                FIRE_ZONE_SECTOR.push(null)
                INSPECTION_TYPE.push(null)
                COMPANY_CODE.push(site.company_code)
                MMID_ITEM.push(null)
                MDG_ID.push(site.mdg_id)
                LOCUS_ID.push(site.locus_id)
                PM_INTERVAL.push(null)
                DEFAULT_DUEDATE.push(null)


                //ps
                PM_LIST_ID.push(fuzeData[i].QUOTE_NUMBER)
                PM_LOCATION_NAME.push(site.site_id+"^"+site.site_name)
                PS_LOCATION_ID.push(site.ps_loc) 
                PM_ITEM_UNID.push(site.meta_universalid)
                PM_COST.push(fuzeData[i].PRICE_PER_UNIT.toString())
                PRICE.push(null)
                LINE.push(fuzeData[i].LINE_NUMBER.toString())
                //EXPENSE_PROJ_ID_PS.push(datas2.expenseProjId[0])
                SCHEDULE.push(null)
                ITEM_LINE_STATUS.push(null)
                LINE_SCH_MATCH_STATUS.push(null)
                PM_LIST_ITEM_UUID.push(null)
                LINE_RECV_STATUS.push(null)
                PM_ITEM_START_DATE.push(moment().format('DD/MM/YYYY'))
                  PM_ITEM_DUE_DATE.push(moment(fuzeData[i].PO_DUE_DATE).format('DD/MM/YYYY'))
                  PM_ITEM_STATUS.push('PENDING')
                   UPDATE_ACTION.push('INSERT')
                   LAST_UPDATED_BY.push('SYSTEM_CREATED')
                }


                let params= {
                    PMLIST_ITEMCOUNT: 1,
                   PM_LIST_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [fuzeData[0].PO_REFERENCE] },
                   PM_LIST_YEAR: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [(req.body.pmInfo.pmYear).toString()]},
                    PM_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [pmType] },
                   FREQUENCY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [req.body.pmInfo.frequency] },
                    MARKET: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [market]},
                    SUB_MARKET: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [subMarket]},
                    PM_GROUP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val:['PM'] },
                   PM_MANAGER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val:[managerDetails.fname+" "+managerDetails.lname] },
                    PM_MANAGER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val:[managerDetails.userid]},
                    LOCATION_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ['SITE']},
                    PS_ITEM_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [pmData.PO_ITEM_ID]},
                    BUYER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [fuzeData[0].REQUESTER]},
                    CREATER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val:[fuzeData[0].REQUESTER]},
                    APPROVER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [null] },
                    VENDOR_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val:[vendorDetails.vendor_id.toString()]},
                    VENDOR_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [vendorDetails.vendor_name] },
                    VENDOR_PSID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [vendorDetails.peoplesoft_id] },
                    PO_BU: { type: oracledb.STRING, dir: oracledb.BIND_IN, val:[""] },
                    COST_CENTER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [pmData.COST_CENTER] },
                    PRODUCT_CD: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [pmData.PROJECT_CODE] },
                    EXPENSE_PROJ_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val:[req.body.expenseProjId[0]] },
                    PO_EMAIL_DISTRO: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [req.body.poBUInfo.poEmailDetails[0].po_emails] },
                    PO_NUM: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [fuzeData[0].S4_PURCHASE_DOC_NUM] },
                    PM_LIST_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ['PENDING']},
                    PS_POLL_IND: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ["N"] },
                   NOTIFY_POTEAM: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ['N'] },
                  //CREATED_DATE : {type: oracledb.STRING, dir: oracledb.BIND_IN, val: ["31/01/2023"] },
                    PO_ENTERED_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val:[ moment(fuzeData[0].PO_DUE_DATE).format('DD/MM/YYYY')]},
                   APPLY_PM_VENDOR: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ['N'] },
                   PM_BATCH_SIZE: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: [1] },
                    PO_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [poStatus] },
                    BUYER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [fuzeData[0].BUYER_ID] },
                    EMP_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [managerDetails.empid] },
                    IS_COMPLETED: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ['N']},
                    IS_VENDOR_REQUESTED: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ['N'] },
                    BUYER_EMAIL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [managerDetails.email]},
                    MANAGER_EMAIL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [managerDetails.email]},
                    VENDOR_EMAIL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [vendorDetails.service_email]},
                    ASSOCIATED_TYPE_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [null] },
                   MMID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [fuzeData[0].MATERIAL_ITEM_ID]},
                   WBS_ELEMENT: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [fuzeData[0].WBS_ELEMENT_EXP]},
                    ENTERPRISE_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [managerDetails.enterprise_id ]},
                    IS_CREATED_BY_FE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ['N']},
                    CREATOR_EMAIL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [managerDetails.email] },



                    IOP_ITEMCOUNT: PM_LOCATION_NAME_IOP.length,
                    PM_LOCATION_NAME_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_NAME_IOP },
                    PM_LOCATION_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_STATUS },
                    PM_LOCATION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_UNID },
                    PS_LOCATION_ID_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PS_LOCATION_ID_IOP },
                    PM_EQUIPMENT_MAKER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_EQUIPMENT_MAKER },
                    PM_LOCATION_ONAIR_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_ONAIR_DATE },
                    PM_LOCATION_CALLOUTZONE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_CALLOUTZONE },
                    SWITCH_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SWITCH_NAME },
                    LOCATION_MANAGER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCATION_MANAGER },
                    LOCATION_MANAGER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCATION_MANAGER_ID },
                    FIELDENGINEER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: FIELDENGINEER },
                    FIELDENGINEER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: FIELDENGINEER_ID },
                    PM_COST_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_COST_IOP },
                    EQUIPMENT_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_STATUS },
                    LOCATION_PRIORITY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCATION_PRIORITY },
                    PM_ITEM_START_DATE_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_START_DATE_IOP },
                    PM_ITEM_DUE_DATE_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_DUE_DATE_IOP },
                    PM_ITEM_STATUS_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_STATUS_IOP },
                    DEFAULT_PM_VENDOR_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: DEFAULT_PM_VENDOR_ID },
                    DEFAULT_PM_VENDOR_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: DEFAULT_PM_VENDOR_NAME },
                    INCLUDED_IN_PMLIST: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: INCLUDED_IN_PMLIST },
                    PO_ITEM_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_ITEM_ID },
                    DESCRIPTION: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: DESCRIPTION },
                    TOTAL_COST: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: TOTAL_COST },
                    SCHEDULED_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SCHEDULED_DATE },
                    PO_ITEM_DESCRIPTION: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_ITEM_DESCRIPTION },
                    EQUIPMENT_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_UNID },
                    FIRE_ZONE_SECTOR: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: FIRE_ZONE_SECTOR },
                    INSPECTION_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: INSPECTION_TYPE },
                    COMPANY_CODE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: COMPANY_CODE },
                    MMID_ITEM: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: MMID_ITEM },
                    MDG_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: MDG_ID },
                    LOCUS_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCUS_ID },
                    PM_INTERVAL:{ type: oracledb.STRING, dir: oracledb.BIND_IN, val:PM_INTERVAL},
                    DEFAULT_DUEDATE:{ type: oracledb.STRING, dir: oracledb.BIND_IN, val:DEFAULT_DUEDATE},
                    



                    PS_ITEMCOUNT: PM_LIST_ID.length,
                    PM_LIST_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LIST_ID },
                    PM_LOCATION_NAME_PS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_NAME },
                    PS_LOCATION_ID_PS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PS_LOCATION_ID },
                    PM_ITEM_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_UNID },
                    PM_COST: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_COST },
                    PRICE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PRICE },
                    LINE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE },
                    SCHEDULE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SCHEDULE },
                    ITEM_LINE_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ITEM_LINE_STATUS },
                    LINE_SCH_MATCH_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE_SCH_MATCH_STATUS },
                    LINE_RECV_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE_RECV_STATUS },
                    PM_ITEM_START_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_START_DATE },
                    PM_ITEM_DUE_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_DUE_DATE },
                    PM_ITEM_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_STATUS },
                    UPDATE_ACTION: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: UPDATE_ACTION },
                    LAST_UPDATED_BY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LAST_UPDATED_BY },
                    PM_LIST_ITEM_UUID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LIST_ITEM_UUID },

                    RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
                };



                
                let query = queryFactory.fetchQuery('loadApprovedPMList');
                let responseArr = new Array();
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if(err)
                    {
                        //console.log('error',err)
                    }
                    else
                    {
                        let query1 = queryFactory.fetchQuery('updateFuzeData')
                        let paramss= {
                            FUZE_TRACKINGNUM: fuzeData[0].PO_ID,
                            PM_LIST_NAME:fuzeData[0].PO_REFERENCE,
                            FUZE_REQUEST_ID:fuzeData[0].PURCHASE_ORDER_REQUEST_ID

                        }
                        //let query1=queryFactory.fetchQuery(`update vendorpm_list SET FUZE_TRACKINGNUM=${datas4[0].PO_ID},FUZE_REQUEST_ID=${datas4[0].PURCHASE_ORDER_REQUEST_ID} where pm_list_name=${datas4[0].PO_REFERENCE}`);
                        //let para=''
                        oraUtil.execute(query1, paramss,function (err, result, outbinds, rowsAffected) {})
                    }       
                })
            }
        })
    })

},
    getPmlistAndItemsFromPS: function (req, res, next) {
        logger.info("getPmlistAndItemsFromPS function invoked");
        let query = '';
        let output = {};
        let resArray = []
        let erp_flag=config.PMList.erpjob
        let market = req.query.market ? req.query.market : null;
        let subMarket = req.query.submarket ? req.query.submarket : null;
        let managerId = req.query.managerId ? req.query.managerId : null;

        if (_.isEmpty(market) || market == 'undefined' || market == 'null') {
            logger.debug("## IOP ## => Required field market cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field market cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            market = market.toUpperCase();
        }

        if (_.isEmpty(subMarket) || subMarket == 'undefined' || subMarket == 'null') {
            logger.debug("## IOP ## => Required field subMarket cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field subMarket cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            subMarket = subMarket.toUpperCase();
        }

        if (_.isEmpty(managerId) || managerId == 'undefined' || managerId == 'null') {
            logger.debug("## IOP ## => Required field managerId cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field managerId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        } else {
            managerId = managerId.toUpperCase();
        }

        if (_.isEmpty(req.body) || req.body == 'undefined' || !(req.body && req.body.pmInfo && req.body.vendors && req.body['feandmgrs'] && req.body.poBUInfo)) {
            var err = new error("400", "Bad Request", "pmInfo,FeandMgrs,vendors,poEmailDetails,poBusinessDetails cannot be null/undefined/invalid");
            output['error'] = err;
            return res.status(400).json(output);
        }
       
        let { pmInfo, feandmgrs, vendors, poBUInfo, expenseProjId, pmTypeInfo } = req.body;
        let { poNum, pmYear, frequency } = pmInfo;      
        poNum = poNum.trim()
        let sitesList = {};
        let poStatusMappingObject = {};
        let managerName = feandmgrs.find(i => i.userid.toLowerCase() == managerId.toLowerCase());
        let managerEmail = managerName.email;
        managerName ? managerName = managerName['lname'] + ', ' + managerName['fname'] : res.status(400).json(new error("400", "Bad Request", "Required field managerId is not valid"));

        let pmListItems = []
        let opsTrackerSitesList = []
        let PM_TYPE = null;
        let poIdMap = {};

        // PMList
        let [PM_LIST_NAME, PM_LIST_YEAR, PM_TYPE_ID, FREQUENCY, MARKET, SUB_MARKET, PM_GROUP, PM_MANAGER, PM_MANAGER_ID, LOCATION_TYPE, PS_ITEM_ID, BUYER,
            CREATER, APPROVER, VENDOR_ID, VENDOR_NAME, VENDOR_PSID, PO_BU, COST_CENTER, PRODUCT_CD, EXPENSE_PROJ_ID, BATCH_SIZE, PO_STATUS, BUYER_ID, EMP_ID,
            PO_EMAIL_DISTRO, PO_NUM, PM_LIST_STATUS, PS_POLL_IND, NOTIFY_POTEAM, CREATED_DATE, PO_ENTERED_DATE, APPLY_PM_VENDOR,
            IS_COMPLETED, IS_VENDOR_REQUESTED, BUYER_EMAIL, MANAGER_EMAIL, VENDOR_EMAIL, ASSOCIATED_TYPE_ID] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []];
        var params = {};

        // PMListItesm-IOP
        let [PM_LOCATION_NAME_IOP, PM_LOCATION_STATUS, PM_LOCATION_UNID, PS_LOCATION_ID_IOP, PM_EQUIPMENT_MAKER, PM_LOCATION_ONAIR_DATE, PM_LOCATION_CALLOUTZONE,
            SWITCH_NAME, LOCATION_MANAGER, LOCATION_MANAGER_ID, FIELDENGINEER, FIELDENGINEER_ID, PM_COST_IOP, LOCATION_PRIORITY, EQUIPMENT_STATUS, PM_ITEM_START_DATE_IOP,
            PM_ITEM_DUE_DATE_IOP, PM_ITEM_STATUS_IOP, DEFAULT_PM_VENDOR_ID, DEFAULT_PM_VENDOR_NAME,
            INCLUDED_IN_PMLIST, PO_ITEM_ID, DESCRIPTION, TOTAL_COST, SCHEDULED_DATE] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []]

        // PMListitems - PS
        let [PM_LIST_ID, PM_LOCATION_NAME, PS_LOCATION_ID, PM_ITEM_UNID, PM_COST, PRICE, LINE, EXPENSE_PROJ_ID_PS,
            SCHEDULE, ITEM_LINE_STATUS, LINE_SCH_MATCH_STATUS, LINE_RECV_STATUS, PM_ITEM_START_DATE, PM_ITEM_DUE_DATE, PM_ITEM_STATUS, UPDATE_ACTION, LAST_UPDATED_BY] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []]
        if(erp_flag==='N')
        {
        async.series([
            (callback) => {
                params1 = {po_num:poNum};
                query =queryFactory.fetchQuery('getPOToCheck');
                oraUtil.execute(query, params1, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PO NUM data");
                        logger.info("Error in retriving PO NUM data: " + err);
                        callback(err);
                    }
                    else if(result.length>0){
                        logger.info("Getting PO data:" + result.length);
                        err = new error("400", "Invalid PO#", "The PO has already existed");
                        logger.info("Duplicate PO NUM : " + result[0].PO_NUM);
                        callback(err);
                    }
                    else{
                        callback();
                    }
                });
            },
            (callback) => {
                params = {};
                query = queryFactory.fetchQuery('getPOStatusRefTableData')
                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PO Status ref data");
                        logger.info("Error in retriving PO Status ref data: " + err);
                        callback(err);
                    }
                    else {
                        for (let i = 0; i < result.length; i++) {
                            poStatusMappingObject[result[i]['PO_STATUS_CD']] = result[i]['PO_STATUS'];
                        }
                        logger.info("Getting all PO Status ref data:" + result.length);
                        callback();
                    }
                });
            },
            (callback) => {
                let poNumList = poNum.split(',').filter(i => i.length > 0).map(i => i.trim())
                query = queryFactory.fetchQuery('getPSPollDataFromPSTable');
                query = query.split('business_unit IN (')[0];
                query += `po_id in (`;
                params = poNumList;
                for (let i = 0; i < poNumList.length; i++)
                    query += (i > 0) ? ", :" + i : ":" + i;
                query += ")";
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
                            callback(errCon);
                        }
                        connection.execute(query, params, { autoCommit: true, outFormat: oracledb.OBJECT, maxRows: 500 * (params.length) }, function (err, result) {
                            if (err) {
                                err = new error("500", "Internal Server Error", "Error getting PMListItems of PO#");
                                logger.debug("Error in getting PMListItems of PO#: " + err);
                                connection.release(
                                    function (err) {
                                        if (err) {
                                            logger.error(err.message);
                                        }
                                    });
                                callback(err);
                            }
                            result = result && result.rows ? result.rows : null;
                            if (result.length == 0) {
                                err = new error("400", "Invalid PO#", "No data found for PO#");
                                logger.info("No data found for PO#: ");
                                callback(err)
                            } else {

                                PM_TYPE = pmTypeInfo.find(i => i.PO_ITEM_ID == result[0]['PM_TYPE_ITEM_ID'].toUpperCase())
                                PM_TYPE ? PM_TYPE = PM_TYPE['EQUIPMENT_TYPE'] : callback(new error("500", "Internal Server Error", "No valid pmType value found"))
                            }

                            poIdMap = {};
                            result.forEach(i => {
                                poIdMap[i['PO ID']] ? poIdMap[i['PO ID']].push(i) : poIdMap[i['PO ID']] = [i]
                            })
                            connection.release(function (err) {
                                logger.info("PS connection released")
                                if (err) {
                                    callback(err)
                                }
                            });
                            callback()
                        });
                    });
            },
            (callback) => {
                let location = 'SITE';
                // switch type is not yet defined. After adding it in the opsTracker API call replace 'custom_switchEquipment' below with the reuired value
                (location && location == 'SITE') ? location = 'custom_siteEquipment' : ((location && location == 'SWITCH') ? location = 'custom_switchEquipment' : location = null);
                let url = config.opsTrackerService.url;
                let args = {
                    parameters: {
                        api_recordtype: location,
                        market, submarket: subMarket, mgrid: ['TOWER', 'POLE'].includes(PM_TYPE) ? '' : managerId, etype: PM_TYPE || 'GENERATOR'
                    },
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                let self = this;
                if(config.replaceOPSAPITOIOP === 'Y'){
                    let etype =  PM_TYPE || 'GENERATOR'
                    url= config.iopServiceUrl + `/sitenest/iop/api/opsinv/equipmentInfo/${etype}`
                    args.parameters = {
                        area: market,
                        region: subMarket,
                        mgr_id: managerId
                    }
                    ['TOWER', 'POLE'].includes(PM_TYPE) ? delete args.parameters.mgr_id : null;
                }

                logger.info(url, args, PM_TYPE)

                restClient.get(url, args, function (data, response) {
                    if (data && data.data && data.data.listitems && data.data.listitems.length > 0) {
                        let pmListStatusMapper = {}
                        const priorityStatusMapper = {
                            '3': 'LOW', '2': 'MEDIUM', '1': "HIGH"
                        }
                        let list = JSON.parse(JSON.stringify(data.data));
                        opsTrackerSitesList = JSON.parse(JSON.stringify(data.data))
                        let resultCount = 0
                        let errorData = null;

                        Object.keys(poIdMap).forEach(po => {

                            self.insertPolledPMlistData(poIdMap[po], opsTrackerSitesList, req, managerId, poStatusMappingObject, function (data, errData) {
                                resultCount += 1;
                                if (errData) {
                                    if (errorData) {
                                        errorData.detail += ', ' + errData.detail + ' of PO#:' + po
                                    }
                                    // else if(errorPeople){
                                    //     errData.detail=errorPeople.detail.split('PO')[0]+'PO#:'+ po +errorPeople.detail.split('PO')[1]
                                    //     errorData=errData
                                    // }
                                    else {
                                        errData.detail = errData.detail + ' of PO#:' + po
                                        errorData = errData
                                    }

                                }
                                if (resultCount == Object.keys(poIdMap).length) {
                                    if (errorData) {
                                        callback(errorData)
                                    }
                                    else {
                                        callback()
                                    }
                                }
                            });
                        })
                    } else {
                        logger.info(" No data found for Site/Switch List ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned Site/Switch values");
                        callback(err)
                    }
                }, function (err) {
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the Site/Switch List");
                    callback(err1)
                });
            }
        ], function (err, result) {
            if (err) {
                let Err = new error('500', 'Internal sever error', err);
                logger.error(err);
                resArray.push(err);
                output.error = resArray
                res.status(500).json({ errors: err });
            } else {
                return res.status(200).json({ 'result': 'Success' })
            }
        });
    }
    else{
        let self = this;
        self.getPmlistAndItemsFrom1ERP(req)
    }

    },

    insertPolledPMlistData: function (result, sitedData, req, managerId, poStatusMappingObject, callback) {
        try {

            let { pmInfo, feandmgrs, vendors, poBUInfo, expenseProjId, pmTypeInfo } = req.body;
            let { poNum, pmYear, frequency } = pmInfo;
            poNum = poNum.trim()
            let sitesList = {};
            let managerName = feandmgrs.find(i => i.userid.toLowerCase() == managerId.toLowerCase());
            let managerEmail = managerName.email;
            managerName ? managerName = managerName['lname'] + ', ' + managerName['fname'] : res.status(400).json(new error("400", "Bad Request", "Required field managerId is not valid"));

            let pmListItems = []
            let PM_TYPE = '';

            // PMList
            let [PM_LIST_NAME, PM_LIST_YEAR, PM_TYPE_ID, FREQUENCY, MARKET, SUB_MARKET, PM_GROUP, PM_MANAGER, PM_MANAGER_ID, LOCATION_TYPE, PS_ITEM_ID, BUYER,
                CREATER, APPROVER, VENDOR_ID, VENDOR_NAME, VENDOR_PSID, PO_BU, COST_CENTER, PRODUCT_CD, EXPENSE_PROJ_ID, BATCH_SIZE, PO_STATUS, BUYER_ID, EMP_ID,
                PO_EMAIL_DISTRO, PO_NUM, PM_LIST_STATUS, PS_POLL_IND, NOTIFY_POTEAM, CREATED_DATE, PO_ENTERED_DATE, APPLY_PM_VENDOR,
                IS_COMPLETED, IS_VENDOR_REQUESTED, BUYER_EMAIL, MANAGER_EMAIL, VENDOR_EMAIL, ASSOCIATED_TYPE_ID, MMID, WBS_ELEMENT, ENTERPRISE_ID,createdBy_EID,modifiedBy_EID, IS_CREATED_BY_FE, CREATOR_EMAIL] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []];
            var params = {};

            // PMListItesm-IOP
            let [PM_LOCATION_NAME_IOP, PM_LOCATION_STATUS, PM_LOCATION_UNID, PS_LOCATION_ID_IOP, PM_EQUIPMENT_MAKER, PM_LOCATION_ONAIR_DATE, PM_LOCATION_CALLOUTZONE,
                SWITCH_NAME, LOCATION_MANAGER, LOCATION_MANAGER_ID, FIELDENGINEER, FIELDENGINEER_ID, PM_COST_IOP, LOCATION_PRIORITY, EQUIPMENT_STATUS, PM_ITEM_START_DATE_IOP,
                PM_ITEM_DUE_DATE_IOP, PM_ITEM_STATUS_IOP, DEFAULT_PM_VENDOR_ID, DEFAULT_PM_VENDOR_NAME,
                INCLUDED_IN_PMLIST, PO_ITEM_ID, DESCRIPTION, TOTAL_COST, SCHEDULED_DATE, PO_ITEM_DESCRIPTION,
                EQUIPMENT_UNID, FIRE_ZONE_SECTOR, INSPECTION_TYPE, COMPANY_CODE, MMID_ITEM, MDG_ID, LOCUS_ID, PM_INTERVAL, DEFAULT_DUEDATE] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []]

            // PMListitems - PS
            let [PM_LIST_ID, PM_LOCATION_NAME, PS_LOCATION_ID, PM_ITEM_UNID, PM_COST, PRICE, LINE, EXPENSE_PROJ_ID_PS,
                SCHEDULE, ITEM_LINE_STATUS, LINE_SCH_MATCH_STATUS, PM_LIST_ITEM_UUID, LINE_RECV_STATUS, PM_ITEM_START_DATE, PM_ITEM_DUE_DATE, PM_ITEM_STATUS, UPDATE_ACTION, LAST_UPDATED_BY] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []]

            let validation = false;
            let [isBuyerGoodToTango, vendorGoodToTango] = [null, null];

            if (result.length > 0) {
                let buyerId = result[0]['Buyer EmpId'].trim();
                isBuyerGoodToTango = feandmgrs.find(i => buyerId == i.empid.trim());
                vendorGoodToTango = vendors.find(i => i.peoplesoft_id + '' == result[0]['Vendor ps_id'] + '');
            }

            let tempBuyerValidation = isBuyerGoodToTango
            if (config.PMList.ignoreBuyerCase) {
                tempBuyerValidation = true
                vendorGoodToTango = vendors[0]
            }

            let buyerNameString = null;
            if (isBuyerGoodToTango) {
                buyerNameString = isBuyerGoodToTango['lname'] + ', ' + isBuyerGoodToTango['fname'];
            }
            if (result && result.length > 0 && tempBuyerValidation && vendorGoodToTango) {

                pmListItems = result;
                PM_LIST_NAME = [result[0]['PO ID'] + '_' + result[0]['PO Reference']];
                PM_LIST_YEAR = [pmYear + ''];
                PM_TYPE_ID = [pmTypeInfo.find(i => i.PO_ITEM_ID == result[0]['PM_TYPE_ITEM_ID'].toUpperCase())['PM_TYPE_ID'] + ''];
                PM_TYPE = pmTypeInfo.find(i => i.PO_ITEM_ID == result[0]['PM_TYPE_ITEM_ID'].toUpperCase())['PM_TYPE_NAME'];
                FREQUENCY = [frequency];
                MARKET = [req.query.market];
                SUB_MARKET = [req.query.submarket];
                PM_GROUP = [pmTypeInfo.find(i => (i.PO_GROUP == 'PM' && i.PO_ITEM_ID == result[0]['PM_TYPE_ITEM_ID'].toUpperCase()))['PO_GROUP']];
                PM_MANAGER = [managerName];
                PM_MANAGER_ID = [managerId.toLowerCase()];
                LOCATION_TYPE = ['SITE'];
                PS_ITEM_ID = [result[0]['PM_TYPE_ITEM_ID']];
                BUYER = [buyerNameString || result[0]['Buyer']];
                CREATER = [result[0]['Creator']];
                APPROVER = [result[0]['Suggested Approver']];
                IS_CREATED_BY_FE = ['N'];
                CREATOR_EMAIL = [null];


                try {
                    VENDOR_ID = [vendors.find(i => +i.peoplesoft_id + '' == +result[0]['Vendor ps_id'] + '')['vendor_id']]
                } catch (err) {

                    logger.debug("error forming the requestData with PS and opstracker data");
                    logger.error(err)
                    errorPeople = new error("500", "Internal Server Error", "Associated vendor information for PO is not available in the system ");
                    //errorData = new error("500", "Internal Server Error", "Error mapping the API requestData with PS and opstracker data");
                    callback(null, errorPeople)
                }

                VENDOR_NAME = [result[0]['Vendor Name']];
                VENDOR_PSID = [result[0]['Vendor ps_id']];
                PO_BU = [result[0]['PO BU']];
                COST_CENTER = [result[0]['Cost Center']];
                PRODUCT_CD = [result[0]['Product']];
                EXPENSE_PROJ_ID = [result[0]['Project ID']];
                PO_EMAIL_DISTRO = [poBUInfo && poBUInfo.poEmailDetails ? poBUInfo.poEmailDetails[0].po_emails : null];
                PO_NUM = [result[0]['PO ID']];
                PO_STATUS = [poStatusMappingObject[result[0]['PO Status']]];
                if (isBuyerGoodToTango) {
                    BUYER_ID = [isBuyerGoodToTango['userid'] || null];
                    EMP_ID = [isBuyerGoodToTango['empid'].trim() || null];
                    BUYER_EMAIL = [isBuyerGoodToTango['email'].trim() || null];
                    MANAGER_EMAIL = [managerEmail];
                } else {
                    BUYER_ID = [null];
                    EMP_ID = [null];
                    BUYER_EMAIL = [null];
                    MANAGER_EMAIL = [null]
                }
                //pm staus logic

                PM_LIST_STATUS = []; // set pmList Status
                PS_POLL_IND = ['N'];
                NOTIFY_POTEAM = ['N'];
                CREATED_DATE = [moment(result[0]['Last Activ']).format('DD/MM/YYYY')];
                PO_ENTERED_DATE = [moment(result[0]['PO Date']).format('DD/MM/YYYY')];
                APPLY_PM_VENDOR = ['N'];
                IS_COMPLETED = ['N'];
                IS_VENDOR_REQUESTED = ['N'];
                MMID = [null];
                WBS_ELEMENT = [null];
                ENTERPRISE_ID = [null];
                VENDOR_EMAIL = [vendorGoodToTango.service_email || null];
                ASSOCIATED_TYPE_ID = [...PM_TYPE_ID];

                BATCH_SIZE = [pmListItems.length]

                let pmListStatusMapper = {}
                const priorityStatusMapper = {
                    '3': 'LOW', '2': 'MEDIUM', '1': "HIGH"
                }
                let list = sitedData;
                try {
                    if (list.listitems && list.listitems.length) {
                        list.listitems.forEach(i => {
                            i.ps_loc = i.ps_loc * 1 ? i.ps_loc * 1 + '' : i.ps_loc
                            sitesList[i['ps_loc'] + ''] = i
                        });
                        let removeCount = 0;
                        for (let i = 0; i < pmListItems.length; i++) {
                            let item = { ...pmListItems[i] };
                            if (item['Ln Status'] == 'X') {
                                removeCount += 1;
                                continue;
                            }
                            item["PO Qty"] = item['PO Qty'].trim()
                            item["PO Qty"] = item["PO Qty"] * 1;
                            item["PO Qty"] = item["PO Qty"] + ''

                            item["Price"] = item['Price'].trim()
                            item["Price"] = item["Price"] * 1;
                            item["Price"] = item["Price"] + ''
                            /**
                             * Po Status, Line, Scheduler status mapping to PMLIst Status
                             */

                            if (pmListStatusMapper[item['PO Status']]) {
                                if (!pmListStatusMapper[item['PO Status']]['lineStatus'].includes(item['Ln Status'])) {
                                    pmListStatusMapper[item['PO Status']]['lineStatus'].push(item['Ln Status'])
                                }
                                if (!pmListStatusMapper[item['PO Status']]['matchStatus'].includes(item['Sched Match Status'])) {
                                    pmListStatusMapper[item['PO Status']]['matchStatus'].push(item['Sched Match Status'])
                                }
                            } else {
                                pmListStatusMapper[item['PO Status']] = {
                                    'lineStatus': [item['Ln Status']], 'matchStatus': [item['Sched Match Status']]
                                }
                            }
                            /**
                             * IOP
                             */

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

                            PM_LOCATION_NAME_IOP.push(sitesList[item['Location'] + '']['site_id'] + '^' + (pmListItems[i]['Transaction Item Descr']));
                            PM_LOCATION_STATUS.push(sitesList[item['Location'] + '']['site_status']);
                            PM_LOCATION_UNID.push(sitesList[item['Location'] + '']['meta_universalid']);
                            PS_LOCATION_ID_IOP.push(item["Location"]);
                            if (sitesList[item['Location'] + '']['equipmentinfo'].length > 0) {
                                let equipmentinfo = sitesList[item['Location'] + '']['equipmentinfo'];
                                equipmentinfo = equipmentinfo.sort((a, b) => b.unit_size * 1 - a.unit_size * 1);
                                sitesList[item['Location'] + '']['equipmentinfo'] = equipmentinfo;
                            }
                            PM_EQUIPMENT_MAKER.push(sitesList[item['Location'] + '']['equipmentinfo'].length > 0 ? sitesList[item['Location'] + '']['equipmentinfo'][0]['manufacturer'] : null);
                            PM_LOCATION_ONAIR_DATE.push(moment(sitesList[item['Location'] + '']['soa']).format('DD/MM/YYYY'));
                            PM_LOCATION_CALLOUTZONE.push(sitesList[item['Location'] + '']['site_callout_zone']);
                            SWITCH_NAME.push(sitesList[item['Location'] + '']['switch']);
                            LOCATION_MANAGER.push(sitesList[item['Location'] + '']['manager_name']);
                            LOCATION_MANAGER_ID.push(sitesList[item['Location'] + '']['manager_id']);
                            FIELDENGINEER.push(sitesList[item['Location'] + '']['tech_name']);
                            FIELDENGINEER_ID.push(sitesList[item['Location'] + '']['tech_id']);
                            PM_COST_IOP.push(item['PO Qty'] + '');
                            let priorityData = sitesList[item['Location'] + '']['site_priority'] + '';
                            if (priorityData) {
                                priorityData = priorityStatusMapper[priorityData + ''] || null;
                            }
                            LOCATION_PRIORITY.push(priorityData);
                            EQUIPMENT_STATUS.push((sitesList[item['Location'] + '']['equipmentinfo'].length > 0 && PM_TYPE.toUpperCase() == 'GENERATOR') ? sitesList[item['Location'] + '']['equipmentinfo'][0]['gen_status'] + '' : null)
                            PM_ITEM_START_DATE_IOP.push(moment(item['PO Date']).format('DD/MM/YYYY'));
                            PM_ITEM_DUE_DATE_IOP.push(moment(item['Due Date']).format('DD/MM/YYYY'));
                            PM_ITEM_STATUS_IOP.push(itemStatus);
                            DEFAULT_PM_VENDOR_ID.push(...VENDOR_ID);
                            DEFAULT_PM_VENDOR_NAME.push(...VENDOR_NAME);
                            INCLUDED_IN_PMLIST.push('Y');
                            PO_ITEM_ID.push(item['PM_TYPE_ITEM_ID']);
                            DESCRIPTION.push(item['Item Description']);
                            TOTAL_COST.push(item['PO Qty'] + '');
                            PM_INTERVAL.push(null);
                            DEFAULT_DUEDATE.push(null);
                            SCHEDULED_DATE.push(null);
                            PO_ITEM_DESCRIPTION.push(null);
                            EQUIPMENT_UNID.push(null);
                            FIRE_ZONE_SECTOR.push(null);
                            INSPECTION_TYPE.push(null);
                            COMPANY_CODE.push(null);
                            MMID_ITEM.push(null);
                            MDG_ID.push(null);
                            LOCUS_ID.push(null);

                            /**
                             * PS
                             */

                            PM_LIST_ID.push(null);
                            PM_LOCATION_NAME.push(sitesList[item['Location'] + '']['site_id'] + '^' + item["Transaction Item Descr"]);
                            PS_LOCATION_ID.push(item["Location"]);
                            PM_ITEM_UNID.push(sitesList[item['Location'] + '']['meta_universalid']);
                            PM_COST.push(item["PO Qty"] + '');
                            PRICE.push(item['Price'] + '');
                            LINE.push(item['Line'] + '');
                            SCHEDULE.push(item['Sched'] + '');
                            EXPENSE_PROJ_ID_PS.push(item['Project ID']);
                            ITEM_LINE_STATUS.push(item['Ln Status']);
                            LINE_SCH_MATCH_STATUS.push(item['Sched Match Status']);
                            LINE_RECV_STATUS.push(item["Recv Status"]);
                            PM_ITEM_START_DATE.push(moment(item['PO Date']).format('DD/MM/YYYY'));
                            PM_ITEM_DUE_DATE.push(moment(item['Due Date']).format('DD/MM/YYYY'));
                            PM_ITEM_STATUS.push(itemStatus);
                            UPDATE_ACTION.push('INSERT');
                            LAST_UPDATED_BY.push(item['Last Modified By']);
                            PM_LIST_ITEM_UUID.push(null);
                        };
                        BATCH_SIZE = [BATCH_SIZE[0] - removeCount]
                    }
                    let po_statuses = Object.keys(pmListStatusMapper);
                    let pmListStatus = null;
                    if (po_statuses.includes('PA')) {
                        pmListStatus = 'PENDING';
                    }
                    if (po_statuses.includes('X')) {
                        pmListStatus = 'CANCELLED';
                    }
                    if (!pmListStatus && po_statuses.includes('A')) {
                        pmListStatus = 'PENDING';
                    }
                    if (!pmListStatus && po_statuses.includes('D')) {
                        if (pmListStatusMapper['D']['lineStatus'].includes('A') || pmListStatusMapper['D']['lineStatus'].includes('C')) {
                            if (pmListStatusMapper['D']['matchStatus'].includes('M')) {
                                pmListStatus = 'PARTIALCOMPLETED';
                            }
                            if (pmListStatusMapper['D']['matchStatus'].includes('N')) {
                                pmListStatus = 'PENDING';
                            }
                        }
                    }
                    if (!pmListStatus && po_statuses.includes('C')) {
                        if (pmListStatusMapper['C']['lineStatus'].includes('C')) {
                            pmListStatus = 'COMPLETED'
                        }
                    }
                    PM_LIST_STATUS = [pmListStatus]
                    let params = {
                        PMLIST_ITEMCOUNT: PM_LIST_NAME.length,
                        PM_LIST_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LIST_NAME },
                        PM_LIST_YEAR: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LIST_YEAR },
                        PM_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: [PM_TYPE] },
                        FREQUENCY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: FREQUENCY },
                        MARKET: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: MARKET },
                        SUB_MARKET: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SUB_MARKET },
                        PM_GROUP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_GROUP },
                        PM_MANAGER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_MANAGER },
                        PM_MANAGER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_MANAGER_ID },
                        LOCATION_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCATION_TYPE },
                        PS_ITEM_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PS_ITEM_ID },
                        BUYER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: BUYER },
                        CREATER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: CREATER },
                        APPROVER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: APPROVER },
                        VENDOR_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: VENDOR_ID.map(i => i + '') },
                        VENDOR_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: VENDOR_NAME },
                        VENDOR_PSID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: VENDOR_PSID },
                        PO_BU: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_BU },
                        COST_CENTER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: COST_CENTER },
                        PRODUCT_CD: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PRODUCT_CD },
                        EXPENSE_PROJ_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EXPENSE_PROJ_ID },
                        PO_EMAIL_DISTRO: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_EMAIL_DISTRO },
                        PO_NUM: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_NUM },
                        PM_LIST_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LIST_STATUS },
                        PS_POLL_IND: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PS_POLL_IND },
                        NOTIFY_POTEAM: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: NOTIFY_POTEAM },
                        // CREATED_DATE : {type: oracledb.STRING, dir: oracledb.BIND_IN, val: CREATED_DATE},
                        PO_ENTERED_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_ENTERED_DATE },
                        APPLY_PM_VENDOR: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: APPLY_PM_VENDOR },
                        PM_BATCH_SIZE: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: BATCH_SIZE },
                        PO_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_STATUS },
                        BUYER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: BUYER_ID },
                        EMP_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EMP_ID },
                        IS_COMPLETED: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: IS_COMPLETED },
                        IS_VENDOR_REQUESTED: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: IS_VENDOR_REQUESTED },
                        BUYER_EMAIL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: BUYER_EMAIL },
                        MANAGER_EMAIL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: MANAGER_EMAIL },
                        VENDOR_EMAIL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: VENDOR_EMAIL },
                        ASSOCIATED_TYPE_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ASSOCIATED_TYPE_ID },
                        MMID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: MMID },
                        WBS_ELEMENT: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: WBS_ELEMENT },
                        ENTERPRISE_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ENTERPRISE_ID },
                        IS_CREATED_BY_FE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: IS_CREATED_BY_FE },
                        CREATOR_EMAIL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: CREATOR_EMAIL },

                        IOP_ITEMCOUNT: PM_LOCATION_NAME_IOP.length,
                        PM_LOCATION_NAME_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_NAME_IOP },
                        PM_LOCATION_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_STATUS },
                        PM_LOCATION_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_UNID },
                        PS_LOCATION_ID_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PS_LOCATION_ID_IOP },
                        PM_EQUIPMENT_MAKER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_EQUIPMENT_MAKER },
                        PM_LOCATION_ONAIR_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_ONAIR_DATE },
                        PM_LOCATION_CALLOUTZONE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_CALLOUTZONE },
                        SWITCH_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SWITCH_NAME },
                        LOCATION_MANAGER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCATION_MANAGER },
                        LOCATION_MANAGER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCATION_MANAGER_ID },
                        FIELDENGINEER: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: FIELDENGINEER },
                        FIELDENGINEER_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: FIELDENGINEER_ID },
                        PM_COST_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_COST_IOP },
                        EQUIPMENT_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_STATUS },
                        LOCATION_PRIORITY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCATION_PRIORITY },
                        PM_ITEM_START_DATE_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_START_DATE_IOP },
                        PM_ITEM_DUE_DATE_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_DUE_DATE_IOP },
                        PM_ITEM_STATUS_IOP: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_STATUS_IOP },
                        DEFAULT_PM_VENDOR_ID: { type: oracledb.NUMBER, dir: oracledb.BIND_IN, val: DEFAULT_PM_VENDOR_ID },
                        DEFAULT_PM_VENDOR_NAME: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: DEFAULT_PM_VENDOR_NAME },
                        INCLUDED_IN_PMLIST: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: INCLUDED_IN_PMLIST },
                        PO_ITEM_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_ITEM_ID },
                        DESCRIPTION: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: DESCRIPTION },
                        TOTAL_COST: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: TOTAL_COST },
                        SCHEDULED_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SCHEDULED_DATE },
                        PO_ITEM_DESCRIPTION: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PO_ITEM_DESCRIPTION },
                        EQUIPMENT_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: EQUIPMENT_UNID },
                        FIRE_ZONE_SECTOR: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: FIRE_ZONE_SECTOR },
                        INSPECTION_TYPE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: INSPECTION_TYPE },
                        COMPANY_CODE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: COMPANY_CODE },
                        MMID_ITEM: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: MMID_ITEM },
                        MDG_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: MDG_ID },
                        LOCUS_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LOCUS_ID },
                        PM_INTERVAL: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_INTERVAL },
                        DEFAULT_DUEDATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: DEFAULT_DUEDATE },


                        PS_ITEMCOUNT: PM_LIST_ID.length,
                        PM_LIST_ID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LIST_ID },
                        PM_LOCATION_NAME_PS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LOCATION_NAME },
                        PS_LOCATION_ID_PS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PS_LOCATION_ID },
                        PM_ITEM_UNID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_UNID },
                        PM_COST: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_COST },
                        PRICE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PRICE },
                        LINE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE },
                        SCHEDULE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: SCHEDULE },
                        ITEM_LINE_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: ITEM_LINE_STATUS },
                        LINE_SCH_MATCH_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE_SCH_MATCH_STATUS },
                        LINE_RECV_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LINE_RECV_STATUS },
                        PM_ITEM_START_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_START_DATE },
                        PM_ITEM_DUE_DATE: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_DUE_DATE },
                        PM_ITEM_STATUS: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_ITEM_STATUS },
                        UPDATE_ACTION: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: UPDATE_ACTION },
                        LAST_UPDATED_BY: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: LAST_UPDATED_BY },
                        PM_LIST_ITEM_UUID: { type: oracledb.STRING, dir: oracledb.BIND_IN, val: PM_LIST_ITEM_UUID },

                        RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
                    };

                    logger.info("##IOP## - Inserting data for polled sites");
                    let query = queryFactory.fetchQuery('loadApprovedPMList');
                    let responseArr = new Array();
                    oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                        let eqType = pmTypeInfo.find(i => i.PM_TYPE_NAME == PM_TYPE)['EQUIPMENT_TYPE']
                        let syncObject = {
                            market: MARKET[0],
                            submarket: SUB_MARKET[0],
                            mgrId: PM_MANAGER_ID[0],
                            pmType: eqType,
                            location: 'SITE'
                        }
                        logger.info('syncing sites with the folowing data', syncObject)
                        if (err) {
                            let errorList = (err + '').split('\n');
                            let errorData = errorList.find(errorDetails => (errorDetails.includes('ORA')));
                            errorData ? (errorData = errorData.split(':')[2]) : errorData = err + '';
                            err = new error("400", "Something went wrong while inserting polled data.Please check the data.", "" + errorData);
                            logger.debug("Error in inserting polled PO approved data: " + err);
                            callback(null, err)
                        }
                        else {
                            commonController.syncSitesWithOtherPMService(syncObject);
                            callback();
                        }
                    }, {  autoCommit: true, rollbackNeeded: true });

                } catch (errorData) {


                    let siteMap = {};
                    let invalidSitesMap = {};
                    let psDataItems = pmListItems.map(i => {
                        siteMap[i['Location']] = i['Transaction Item Descr']
                        return i['Location']
                    });
                    let opsSites = list.listitems.map(i => i['ps_loc']);
                    let invalidSites = psDataItems.filter(i => {

                        if (!opsSites.includes(i)) {
                            invalidSitesMap[i] = siteMap[i]
                            return true;
                        } else {
                            return false;
                        }
                    })
                    let errorText = "The system is unable to find matching Opstracker site record based on peoplesoft location ID in the PO for the sites mentioned. Please correct the OpsTracker sites info for ";
                    Object.keys(invalidSitesMap).forEach(i => {
                        let siteText = invalidSitesMap[i] + '( PSLOCID: ' + i + '), '
                        errorText += siteText
                    })

                    logger.debug("Something went wrong while mapping sites data from PS with opstracker sites ");
                    logger.error(errorData);
                    let err = new error('500', 'Internal Server Error', errorText);
                    callback(null, err)
                }
            } else {

                logger.debug("Either no data retrived from PeopleSoft or vendors/Buyers Name mismatched");
                if(!isBuyerGoodToTango){
                    errorData = new error("400", "Please check the data", "Buyer Id and Emplloyee Id mismatched");
                }
                else if(!vendorGoodToTango){
                    errorData = new error("400", "Please check the data", "Either no data retrived from PeopleSoft or  PeopleSoft Id and Vendor Id mismatched");
                }
                else{
                errorData = new error("400", "Please check the data", "Either no data retrived from PeopleSoft or vendors/Buyers Name mismatched");}
                callback(null, errorData)
            }
        } catch (codeError) {



            logger.debug("error forming the requestData with PS and opstracker data");
            logger.error(codeError)
            errorData = new error("500", "Internal Server Error", "Error mapping the API requestData with PS and opstracker data");
            callback(null, errorData)
        }
    },

    updateOrCreatePMlistsForMismatchedSites: function (req, res, next) {
        /**
         * pmListId input
         * get pmList info
         * get associated pmLists and count of company codes based on pmListId
         * getSites info and comapny code by psLocIds
         * update the sites with pmListId, included_in_pmList, last_upated_by, companyCode
         * create pmLists if any sites left by passing to deleteAndCreatePmlist
         * delete mismatched pmList in the end
         */

        logger.info("## IOP ## => Adjusting synced sites for the Mismatched pm list");
        let output = {};
        let resArray = new Array();
        let pmListInsert = [];
        let self = this;

        let { pmListId } = req.query;

        if (_.isEmpty(pmListId) || pmListId == 'undefined' || pmListId == null) {
            var err = new error("400", "Bad Request", "pmListId cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        async.series([
            (callback) => {
                let query = queryFactory.fetchQuery('getPMlistData').split('and')[0];

                oraUtil.execute(query, { pmListId }, function (err, result) {
                    if (err || result.length != 1) {
                        logger.info("Error getting the data from VP DB for pmList info");
                        let err = new error('500', 'Internal Server Error', "Server was not able to get values from VP DB for pmList info");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                    else {
                        logger.info("Succesfully retrived data for mismatched PMlist ");
                        output['pmList'] = result[0];
                        callback();
                    }
                });
            },
            (callback) => {
                let query = queryFactory.fetchQuery('getPMListsSiteCountGroupedByCompanyCodeandPMlist');
                let params = {
                    mgrId: output['pmList']['MANAGER_ID'],
                    createdDate: output['pmList']['CREATED_DATE'],
                    year: output['pmList']['PM_LIST_YEAR'],
                    vendor_id: output['pmList']['VENDOR_ID'],
                    pm_type_id: output['pmList']['PM_TYPE_ID'],
                    frequency: output['pmList']['FREQUENCY'],
                }

                oraUtil.execute(query, params, function (err, result) {
                    if (err) {
                        logger.info("Error getting the grouped pmList sites count data from VP DB ");
                        let err = new error('500', 'Internal Server Error', "Server was not able to get grouped pmList sites count from VP DB");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                    else {
                        logger.info("Succesfully retrived grouped pmList sites count  ");
                        output['relatedSitesCountData'] = result;
                        callback();
                    }
                });
            }, (callback) => {
                let url = config.opsTrackerService.url;
                let args = {
                    parameters: {
                        api_recordtype: "c2region",
                        api_size: 0,
                        api_fields: 'po_emails,po_business_units',
                        'api_where_1[key]': 'area',
                        'api_where_1[operator]': 'equals',
                        'api_where_1[value]': output['pmList']['MARKET'],
                        'api_where_2[condition]': 'and',
                        'api_where_2[key]': 'region',
                        'api_where_2[operator]': 'equals',
                        'api_where_2[value]': output['pmList']['SUB_MARKET']
                    },
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };

                restClient.get(url, args, function (data, response) {
                    logger.info("## IOP ## => Recieved POEmails, PO_BU Data at market level")
                    if (data && data.data && data.data.listitems && data.data.listitems.length > 0) {
                        let tempPoBusinessDetails = JSON.parse(JSON.stringify(data.data.listitems));
                        if (tempPoBusinessDetails.length > 0 && tempPoBusinessDetails[0]['po_business_units'].length > 0) {
                            output['poBusinessDetails'] = tempPoBusinessDetails[0]['po_business_units'].split(',')
                        }
                        callback();
                    } else {
                        logger.debug("## IOP ## => No po bussiness info found ");
                        let err = new error('500', 'Internal Server Error', "Server has not returned PO_BU field values");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                }, function (err) {
                    logger.debug("## IOP ## => Internal server error occured while fetching the PoDistro, PO_BU ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the PO BU");
                    resArray.push(err1);
                    output.errors = resArray;
                    res.status(500).json(output);
                });
            },
            (callback) => {
                let query = queryFactory.fetchQuery('getPSLocationIdsOfMismatchedList') + ` and b.current_pobu in ('${output['poBusinessDetails'].join("','")}')`;

                oraUtil.execute(query, { pmListId }, function (err, result) {
                    if (err) {
                        logger.info("Error getting the company code, ps_location_id data of mismatched sites");
                        let err = new error('500', 'Internal Server Error', "Server was not able to get the company code, ps_location_id data of mismatched sites");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    }
                    else {
                        logger.debug("Succesfully retrived the company code, ps_location_id data of mismatched sites");
                        output['mismatchedSitesCompanyRefData'] = result;
                        callback();
                    }
                });
            },
            (callback) => {
                //mismatched sites data with company code mapping
                let mismatchedSitesByCompanyCode = {};
                output['mismatchedSitesCompanyRefData'].forEach(i => {
                    if (!mismatchedSitesByCompanyCode[i.COMPANY_CODE_PS]) {
                        mismatchedSitesByCompanyCode[i.COMPANY_CODE_PS] = [];
                    }
                    mismatchedSitesByCompanyCode[i.COMPANY_CODE_PS].push(i);
                })

                //related pmLists with company Code mapping
                let realtedPMlistsCompanyCode = {};
                output['relatedSitesCountData'].forEach(i => {
                    if ((i.PM_ITEM_STATUS != 'MISMATCHED') && (['DRAFT', 'REQUESTED', 'PENDING', 'PARTIALCOMPLETED'].includes(i.PM_LIST_STATUS))) {
                        if (!realtedPMlistsCompanyCode[i['COMPANY_CODE']]) {
                            realtedPMlistsCompanyCode[i['COMPANY_CODE']] = [];
                        }
                        realtedPMlistsCompanyCode[i['COMPANY_CODE']].push(i);
                    }
                })

                output['mappers'] = { mismatchedSitesByCompanyCode, realtedPMlistsCompanyCode };
                callback();
            },
            (callback) => {
                let query = queryFactory.fetchQuery('updateSyncedSitesToMatchingPMlist');
                let changes = [];
                pmListInsert = [];
                Object.keys(output['mappers']['mismatchedSitesByCompanyCode']).forEach(code => {
                    if (output['mappers']['realtedPMlistsCompanyCode'][code]) {
                        let pmListItems = output['mappers']['mismatchedSitesByCompanyCode'][code];

                        let mismatchedSitesCountForCompanyCode = pmListItems.length;
                        let pmListMapper = {};
                        output['mappers']['realtedPMlistsCompanyCode'][code].forEach(i => {
                            let slotsAvailable = [];
                            slotsAvailable.push(400 - i['COUNT(*)']);

                            if (mismatchedSitesCountForCompanyCode > 0) {
                                if (slotsAvailable >= mismatchedSitesCountForCompanyCode) {
                                    mismatchedSitesCountForCompanyCode = 0;
                                    pmListMapper[i.PM_LIST_ID] = { COMPANY_CODE: code, PM_LIST_STATUS: i.PM_LIST_STATUS, sites: pmListItems.splice(0, pmListItems.length).map(i => i.PM_LIST_ITEM_ID) };
                                } else {
                                    mismatchedSitesCountForCompanyCode -= slotsAvailable;
                                    pmListMapper[i.PM_LIST_ID] = { COMPANY_CODE: code, PM_LIST_STATUS: i.PM_LIST_STATUS, sites: pmListItems.splice(0, slotsAvailable).map(i => i.PM_LIST_ITEM_ID) };
                                }
                            }
                        })

                        let params = {
                            PM_LIST_ID: pmListId,
                            COMPANY_CODE: code,
                            pmListMapper,
                            insertSites: pmListItems
                        }
                        changes.push(params);
                    } else {
                        let insertSites = output['mappers']['mismatchedSitesByCompanyCode'][code];
                        pmListInsert.push(...insertSites);
                    }
                })

                let pmListUpdates = {};

                changes.forEach((i, idx) => {
                    if (Object.keys(i.pmListMapper).length > 0) {
                        pmListUpdates = { ...pmListUpdates, ...i.pmListMapper };
                    }

                    if (i.insertSites.length > 0) {
                        pmListInsert.push(...i.insertSites)
                    }
                })

                logger.info("Updates : " + JSON.stringify(pmListUpdates));
                logger.info("Inserts : " + JSON.stringify(pmListInsert));
                logger.info("Changes : " + JSON.stringify(changes));

                if (Object.keys(pmListUpdates).length == 0) {
                    callback();
                } else {
                    Object.keys(pmListUpdates).forEach((id, idx) => {
                        let tempQuery = query + '0, ' + pmListUpdates[id]['sites'].join(',') + ' )';
                        if (['PENDING', 'PARTIALCOMPLETED'].includes(pmListUpdates[id]['PM_LIST_STATUS'])) {
                            tempQuery = tempQuery.replace('set', "set PM_ITEM_ACTION='ADD_SITE'")
                        }
                        oraUtil.execute(tempQuery, { 'PM_LIST_ID': pmListId, 'NEW_PM_LIST_ID': id, 'COMPANY_CODE': pmListUpdates[id]['COMPANY_CODE'] }, function (err, result) {
                            if (err) {
                                logger.info("Error updating pmListId of mismatched sites");
                                let err = new error('500', 'Internal Server Error', "Server was not able to update pmListId of mismatched sites");
                                resArray.push(err);
                                output.errors = resArray;
                                if (idx + 1 == Object.keys(pmListUpdates).length) {
                                    callback(err);
                                }
                            }
                            else {
                                logger.info("Succesfully updating pmListId of mismatched sites");
                                if (idx + 1 == Object.keys(pmListUpdates).length) {
                                    (output.errors && output.errors.length > 0) ? callback(new error('500', 'Internal Server Error', "Server was not able to update pmListId of mismatched sites")) : callback();
                                }
                            }
                        },  {autoCommit: true, rollbackNeeded: true});
                    })
                }
            },
            (callback) => {
                /**
                 * create pmlist paylaod generation using retrived pmList and pmListItemIds, copany code, bu data
                 * 
                 * pmList data of input pmList
                 * pmListInsert sites to form sitesData using pmListItemIds, copany code, bu data
                 * 
                 * send the data as input t function saveToIOP()
                 */
                if (pmListInsert.length == 0) {
                    callback();
                } else {
                    logger.info("Creating newPMlist mapping");
                    try {
                        output['createList'] = {};
                        let pmTypeVal = pmPOTypeRefData.find(i => i.PO_ITEM_ID == output['pmList']['PS_ITEM_ID'])

                        let pmList = {
                            "pm_list_year": output['pmList']['PM_LIST_YEAR'],
                            "pm_type": pmTypeVal ? pmTypeVal.PM_TYPE_NAME : null,
                            "frequency": output['pmList']['FREQUENCY'],
                            "market": output['pmList']['MARKET'],
                            "sub_market": output['pmList']['SUB_MARKET'],
                            "pm_group": pmTypeVal.PO_GROUP ? pmTypeVal.PO_GROUP : output['pmList']['PM_GROUP'],
                            "manager": output['pmList']['MANAGER'],
                            "manager_id": output['pmList']['MANAGER_ID'],
                            "location_type": "SITE",
                            "ps_item_id": output['pmList']['PS_ITEM_ID'],
                            "buyer": output['pmList']['BUYER'],
                            "buyer_id": output['pmList']['BUYER_ID'],
                            "emp_id": output['pmList']['EMP_ID'],
                            "creator": output['pmList']['CREATER'],
                            "approver": null,
                            "vendor_id": output['pmList']['VENDOR_ID'],
                            "vendor_name": output['pmList']['VENDOR_NAME'],
                            "vendor_psid": output['pmList']['VENDOR_PSID'],
                            "po_bu": output['pmList']['PO_BU'],
                            "cost_center": output['pmList']['COST_CENTER'],
                            "product_cd": output['pmList']['PRODUCT_CD'],
                            "expense_proj_id": output['pmList']['EXPENSE_PROJ_ID'],
                            "po_email_distro": output['pmList']['PO_EMAIL_DISTRO'],
                            "po_num": null,
                            "pm_list_status": output['pmList']['PM_LIST_STATUS'],
                            "ps_poll_ind": output['pmList']['PS_POLL_IND'],
                            "po_entered_date": null,
                            "apply_pm_vendor": output['pmList']['APPLY_PM_VENDOR'],
                            "is_list_completed": output['pmList']['IS_COMPLETED'],
                            "is_vendor_requested": output['pmList']['IS_VENDOR_REQUESTED'],
                            "buyer_email": output['pmList']['BUYER_EMAIL'],
                            "vendor_email": output['pmList']['VENDOR_EMAIL'],
                            "manager_email": output['pmList']['MANAGER_EMAIL'],
                            "creator_email": output['pmList']['CREATOR_EMAIL'],
                            "is_created_by_fe": output['pmList']['IS_CREATED_BY_FE'],
                            "associated_type_id": []
                        }

                        let siteOrSwitchList = []
                        let priorityMapper = {
                            'LOW': '3', 'MEDIUM': '2', 'HIGH': '1'
                        }

                        pmListInsert.forEach(i => {
                            let siteMap = {
                                "name": i.PM_LOCATION_NAME,
                                "status": i.PM_LOCATION_STATUS,
                                "unid": i.PM_LOCATION_UNID,
                                "ps_loc_id": i.PS_LOCATION_ID,
                                "locus_id": i.LOCUS_ID,
                                "mdg_id": i.MDG_ID,
                                "switch_name": i.SWITCH_NAME,
                                "location_manager": i.LOCATION_MANAGER,
                                "location_manager_id": i.LOCATION_MANAGER_ID,
                                "fe": i.FIELDENGINEER,
                                "fe_id": i.FIELDENGINEER_ID,
                                "emp_id": null,
                                "buyer_email": null,
                                "manufacturer": i.PM_EQUIPMENT_MAKER,
                                "soa": i.PM_LOCATION_ONAIR_DATE ? moment(i.PM_LOCATION_ONAIR_DATE).format('DD/MM/YYYY') : null,
                                "pm_cost": i.PM_COST,
                                "pm_item_start_date": moment().format('DD/MM/YYYY'),
                                "pm_item_due_date": null,
                                "pm_item_status": 'DRAFT',
                                "default_pm_vendor_id": i.DEFAULT_PM_VENDOR_ID,
                                "default_pm_vendor_name": i.DEFAULT_PM_VENDOR_NAME,
                                "site_priority": priorityMapper[i.LOCATION_PRIORITY] || null,
                                "equipment_status": i.EQUIPMENT_STATUS,
                                "site_callout_zone": i.PM_LOCATION_CALLOUTZONE,
                                "included_in_pmlist": 'Y',
                                "po_item_id": i.PO_ITEM_ID,
                                "description": i.DESCRIPTION,
                                "total_cost": i.TOTAL_COST,
                                "scheduled_date": i.SCHEDULED_DATE ? moment(i.SCHEDULED_DATE).format('DD/MM/YYYY') : null,
                                "po_item_description": i.PO_ITEM_DESCRIPTION ? i.PO_ITEM_DESCRIPTION : null,
                                "equipmetUniqId": i.EQUIPMENT_UNID ? i.EQUIPMENT_UNID : null,
                                "fire_zone_sector": i.FIRE_ZONE_SECTOR ? i.FIRE_ZONE_SECTOR : null,
                                "inspection_type": i.INSPECTION_TYPE ? i.INSPECTION_TYPE : null,
                                "companyCode": i.COMPANY_CODE_PS,
                                "company_po_bu": i.CURRENT_POBU
                            }
                            siteOrSwitchList.push(siteMap)
                        })
                        output['createList'] = { pmList, siteOrSwitchList };
                        self.savePMList({ createList: output['createList'] }, output['pmList']['PM_LIST_NAME'], false, 'DRAFT', null, function (data, err) {
                            if (err) {
                                callback(err)
                            } else {
                                output['createList']['pmListIds'] = data;
                                callback();
                            }
                        })
                    } catch (processError) {
                        logger.debug(" Something went wrong while mapping data ");
                        let err = new error('500', 'Internal Server Error', " Something went wrong while mapping data values");
                        responseArr.push(err);
                        output.errors = responseArr;
                        callback(err)
                    }
                }
            },
            (callback) => {
                if (Object.keys(output).includes('createList') && (pmListInsert.length > 0) && ('pmListIds' in output['createList'])) {
                    let archiveParams = pmListInsert.map(i => i.PM_LIST_ITEM_ID)
                    let archiveQuery = queryFactory.fetchQuery('archiveSites');
                    for (let i = 0; i < archiveParams.length; i++) {
                        archiveQuery += (i > 0) ? ", :" + i : ":" + i;
                    }
                    archiveQuery += ')'

                    oraUtil.execute(archiveQuery, archiveParams, function (err, result, outbinds, rowsAffected) {
                        if (err) {
                            logger.info("Error updating insert sites of mismatched sites");
                            let err = new error('500', 'Internal Server Error', "Server was not able to update insert sites of mismatched sites");
                            resArray.push(err);
                            output.errors = resArray;
                            callback(err);
                        }
                        else {
                            logger.info("Succesfully archived the insert sites of mismatched sites");
                            output['archieved'] = rowsAffected;
                            callback();
                        }
                    },  {autoCommit: true, rollbackNeeded: true});
                } else {
                    callback()
                }
            },
        ], function (err, result) {
            if (err) {
                logger.error(err);
                res.status(500).json({ pmListInsert, output });
            } else {
                if (pmListInsert.length == 0) {
                    return res.status(200).json({ dat: [{ pm_list_id: pmListId }, output['pmList']['PM_LIST_NAME'], false, 'DRAFT'], pmListInsert, output });
                } else {
                    res.status(200).json({ dat: [{ pm_list_id: pmListId }, output['pmList']['PM_LIST_NAME'], false, 'DRAFT'], pmListInsert, output })
                }
            }
        });
    },

    getDiscrepancyDetails: function (req, res, next) {
        logger.info("## VP ## => Getting discrepancy data for Pm List Item:");
       
        let output = {};
       
        let pmListItemId = req.query.pmListItemId || null
        let pmType = req.query.pmType || null
        let resArray = new Array();
        if (_.isEmpty(pmListItemId) || pmListItemId == 'undefined' || pmListItemId == 'null') {
            var err = new error("400", "Bad Request", `Required param pmListItemId cannot be null/undefined`);
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(pmType) || pmType == 'undefined' || pmType == 'null') {
            var err = new error("400", "Bad Request", `Required param pmType cannot be null/undefined`);
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let params = { pm_list_item_id : pmListItemId}
        async.parallel([
            (callback) => {
                if(pmType.toLowerCase() === 'generator pm')
                { 
                    var query = queryFactory.fetchQuery('getDiscrepancyDetailsGntr');
                    oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("Error while getting discrepancy data for generator: " + err);
                        err = new error("500", "Internal Server Error", "Error while getting discrepancy data for Generator");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        output['discrepancyData'] = result.length > 0 ? result : [];
                        callback();
                    }
                    });
                }
                else if(pmType.toLowerCase() === 'hvac pm')
                { 
                    var query = queryFactory.fetchQuery('getDiscrepancyDetailshvac');
                    oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("Error while getting discrepancy data for HVAC: " + err);
                        err = new error("500", "Internal Server Error", "Error while getting discrepancy data for HVAC");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        output['discrepancyData'] = result.length > 0 ? result : [];
                        callback();
                    }
                    });
                }
            },(callback) => {
                if(pmType.toLowerCase() === 'hvac pm')
                { 
                    var query1 = queryFactory.fetchQuery('getAddRemoveHvacs');
                    oraUtil.execute(query1, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("Error while getting discrepancy data for HVAC: " + err);
                        err = new error("500", "Internal Server Error", "Error while getting discrepancy data for HVAC");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        output['addRemoveHvacs'] = result.length > 0 ? result : [];
                        callback();
                    }
                    });
                }
                else{
                    callback();
                }
            },
            (callback) => {
                query = `select PM_LIST_ID, PM_LIST_ITEM_ID,PM_ATTACHMENTS_ID, PM_FILE_CATEGORY, PM_FILE_NAME, PM_FILE_TYPE from VENDORPM_ATTACHMENTS where PM_FILE_NAME not like '%pm_compressed%' and pm_list_item_id in (:pm_list_item_id)`
                oraUtil.execute(query, params, function (err, result1) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error retriving PMListItem attachments data");
                        logger.debug("Error in retriving PMListItem attachments data: " + err);
                        resArray.push(err);
                        output.errors= resArray;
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
            }], function (err, result) {
                if (err) {
                    let Err = new error('500', 'Internal server error', err);
                    logger.error(Err);
                    resArray.push(err);
                    output.errors = resArray
                    res.status(500).json(output);
                } else {
                    return res.status(200).json(output);
                }
            });
        
    },
    getGenHvacDiscrepancy: function (req, res, next) {
        logger.info("## VP ## => Getting discrepancy data for Pm List Item:");
       
        let output = {};
       
        let params={}
        let resArray = new Array();
       async.parallel([
            (callback) => {
                var query = `select * from PM_GEN_DISCREPANCIES`
                    oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("Error while getting data for generator: " + err);
                        err = new error("500", "Internal Server Error", "Error while getting data for Generator");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        output['generatorData'] = result.length > 0 ? result : [];
                        callback();
                    }
                    });
                
            },
            (callback) => {
                query = `select * from PM_HVAC_DISCREPANCIES`
                   oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("Error while getting data for HVAC: " + err);
                        err = new error("500", "Internal Server Error", "Error while getting data for HVAC");
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result)
                        output['hvacData'] = result.length > 0 ? result : [];
                        callback();
                    }
                    });
                
            }], function (err, result) {
                if (err) {
                    let Err = new error('500', 'Internal server error', err);
                    logger.error(Err);
                    resArray.push(err);
                    output.errors = resArray
                    res.status(500).json(output);
                } else {
                    let data=[...output.hvacData, ...output.generatorData]
                    return res.status(200).json(data);
                }
            });
        
    },
    updateAckDiscrepancy : function (req, res, next){
        let pmListId = req.body.pm_list_id
        let pmListItemId = req.body.pm_list_item_id
        let acknowledgedBy = req.body.acknowledged_by 
        var responseArr = new Array();
        var output = {};
        if (!pmListId) {
            let err = new error("400", "Bad Request", `Required param pmListId cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        if (!pmListItemId) {
            let err = new error("400", "Bad Request", `Required param pmListItemId cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        if (_.isEmpty(acknowledgedBy) || acknowledgedBy == 'undefined' || acknowledgedBy == 'null') {
            let err = new error("400", "Bad Request", `Required param acknowledgedBy cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        
        let updatequery = queryFactory.fetchQuery('updateAckDiscrepancy');
         params = {
            PM_LIST_ID: pmListId,
            PM_LIST_ITEM_ID: pmListItemId,
            IS_ACKNOWLEDGED_BY: acknowledgedBy
        }
        
        oraUtil.execute(updatequery, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error updating Acknowledge details");
                logger.info("Error in updating Acknowledge details: " + err);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(500).json(output);
            } else {
                logger.info(`${outbinds}, ${rowsAffected}, ${result}`)
                output.message='Acknowledge updated successfully'
                return res.status(200).json(output)

            }
        }, { autoCommit: true, rollbackNeeded: true });
    },

    getResType: function (req, res, next) {
        let problem_type = req.query.problemType ? req.query.problemType.trim() : null
        let output = {}
        let resArray = []

        if (_.isEmpty(problem_type) || problem_type == 'undefined' || problem_type == 'null' || problem_type.trim().length === 0) {
            logger.debug("Error in SQI resolution type, Required field problem_type cannot be null/undefined");
            var err = new error(400, "Bad Request", "Required field problem_type cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let url = config.iopServiceUrl + `/site/qissue/${encodeURIComponent(problem_type)}/restypes`
        var args = {
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json"
            }
        }
        restClient.get(url, args, function (data, response) {
            logger.info("API call to get SQI resolution type from IOP is initiated")
            if (data && response.statusCode === 200) {
                logger.info(`Successfully received resolution type for problem type : ${problem_type}`)
                output.resolution_type = data && data.choices ? data.choices : []
                return res.status(200).json(output)
            }
            else {
                logger.error(`Error occured while getting resolution type for problem type: ${problem_type}`)
                var err = new error(response && response.statusCode, `Error occured while getting resolution type for problem type: ${problem_type}`, `${data && data.toString()}`)
                resArray.push(err)
                output.errors = resArray
                return res.status(response && response.statusCode).json(output)
            }
        })
    },
    getAllPmListDetails: function (req, res, next) {
        logger.info("##IOP## - PM Data to export to excel in iop pm dashboard");
        var responseArr = new Array();
        var output = {};
        if (_.isEmpty(req.query.mdgId) && _.isEmpty(req.query.market)) {
            let err = new error("400", "Bad Request", `Required param mdgId or market cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        if (_.isEmpty(req.query.year) || req.query.year == 'undefined' || req.query.year == 'null') {
            let err = new error("400", "Bad Request", `Required param year cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        let query = queryFactory.fetchQuery('getAllPmListDetails');
        let params = { mdgId: req.query.mdgId, year: req.query.year };
        if (!!req.query.market) {
            query = query.replace('a.manager_id=:mdgId', 'a.sub_market=:market');
            delete params.mdgId;
            params.market = req.query.market
        }
        let countQuery = 'select count(*) count from' + query.split('from')[1]

        oraUtil.execute(countQuery, params, function (err, total) {
            oraUtil.execute(query, params, function (err, result) {
                if (err) {
                    logger.info("Error fetching PM data", err);
                    let err = new error('500', 'Internal Server Error', "Error retreiving PM Data");
                    responseArr.push(err);
                    output.errors = responseArr;
                    res.status(500).json(output)
                }
                else {
                    logger.info("Succesfully retrieved PM data for excel")
                    res.status(200).json({ result })
                }
            }, { maxRows: total[0].COUNT });
        });
    },
    syncEsaPO : function (req,res,next){
        logger.info(`## I10428 ## => Sync Up PM PO with ESA`)
        let output = {}
        let { pmListId, market, managerId, year, createdBy, feId } = req.body
        if (pmListId == null && market == null && managerId == null && feId == null) {
            let err = new error("400", "Bad Request", "Required fields cannot be null/undefined");
            output.errors = err;
            logger.error(`## I10428 ## =>  Required fields cannot be null/undefined`)
            return res.status(400).json(output);
        }
        let url = `${config.erpesaServiceUrl}/esa/syncPO`;
        logger.info("# I10428 ESA URL: "+url)
        let args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            data : req.body
        }
        new Promise((resolve, reject) => {
            restClient.post(url, args, function (data, response) {
                if(data?.success_message) {
                    logger.info(`## I10428 ## => Successfully processed PO sync up with ESA for pm list id:` + pmListId)
                    resolve(res.status(200).json(data))
                }else {
                    logger.error(`## I10428 ## => Error occured in PO Sync up. Error: ${JSON.stringify(data)}`)
                    reject(data);
                }
            })
            }).catch((err) => {
                logger.error(`## I10428 ## => Error occured in PO Sync up. Error: ${err}`)
                let error_msg=err.message ?err.message : "Error occured while PO sync up"
                let errr =new error("500", "Internal server error",error_msg );
                output.errors = errr;
                return res.status(500).json(output)
            })
    },
    getVendorActions: async function (req, res, next) {
        logger.info("## Vendor Actions ## => Getting vendor actions data");
        
        try {
            const { submarket_name, startdate, enddate } = req.query;
            // Validate required parameters
            if (_.isEmpty(submarket_name) || submarket_name == 'undefined' || submarket_name == 'null') {
                logger.debug("## Vendor Actions ## => Required parameter submarket cannot be null/undefined");
                const err = new Error("Required parameter submarket cannot be null/undefined");
                err.statusCode = 400;
                throw err;
            }
            if (_.isEmpty(startdate) || startdate == 'undefined' || startdate == 'null') {
                logger.debug("## Vendor Actions ## => Required parameter startdate cannot be null/undefined");
                const err = new Error("Required parameter startdate cannot be null/undefined");
                err.statusCode = 400;
                throw err;
            }
            if (_.isEmpty(enddate) || enddate == 'undefined' || enddate == 'null') {
                logger.debug("## Vendor Actions ## => Required parameter enddate cannot be null/undefined");
                const err = new Error("Required parameter enddate cannot be null/undefined");
                err.statusCode = 400;
                throw err;
            }

            const startMoment = moment(startdate, 'YYYY-MM-DD', true);
            const endMoment = moment(enddate, 'YYYY-MM-DD', true);
            // Validate parsed dates
            if (!startMoment.isValid()) {
                logger.debug("## Vendor Actions ## => Invalid startdate format");
                const err = new Error("Invalid startdate format.");
                err.statusCode = 400;
                throw err;
            }
            if (!endMoment.isValid()) {
                logger.debug("## Vendor Actions ## => Invalid enddate format");
                const err = new Error("Invalid enddate format.");
                err.statusCode = 400;
                throw err;
            }

            const formattedStartDate = startMoment.startOf('day').format('DD-MMM-YY HH:mm:ss');
            const formattedEndDate = endMoment.endOf('day').format('DD-MMM-YY HH:mm:ss');
            let query = queryFactory.fetchQuery('vendorOSWActions');
            let params = {
                start_date: formattedStartDate,
                end_date: formattedEndDate
            };
            if (submarket_name.toLowerCase() === 'all') {
                query = query.replace('slur.SUB_MARKET = :submarket\n\t\tAND ', '');
            } else {
                params.submarket = submarket_name;
            }

            const result = await new Promise((resolve, reject) => {
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.error("## Vendor Actions ## => Database error: " + err);
                        reject(err);
                    } else {
                        logger.info(`## Vendor Actions ## => Successfully retrieved ${result.length} vendor actions records`);
                        resolve(result);
                    }
                }, { autoCommit: true });
            });

            let processedResult = [];
            if (result.length > 0) {
                const groupedTargeted = {};
                const nonTargetedActions = [];
                
                result.forEach(row => {
                    const actionOption = row.ACTION_OPTION || row.action_option || '';
                    const requestId = row.LOCK_UNLOCK_REQUEST_ID || row.lock_unlock_request_id;
                    
                    if (actionOption.toLowerCase().includes('targeted')) {
                        if (!groupedTargeted[requestId]) {
                            groupedTargeted[requestId] = {
                                baseRow: { ...row },
                                targetedActions: [],
                                count: 0
                            };
                        }
                        groupedTargeted[requestId].targetedActions.push(actionOption);
                        groupedTargeted[requestId].count++;
                    } else {
                        nonTargetedActions.push(row);
                    }
                });
                Object.values(groupedTargeted).forEach(group => {
                    const combinedRow = { ...group.baseRow };
                    
                    if (group.targetedActions.length > 0) {
                        const actionParts = group.targetedActions.map(action => {
                            const targetedIndex = action.toLowerCase().indexOf('targeted');
                            if (targetedIndex !== -1) {
                                const afterTargeted = action.substring(targetedIndex + 'targeted'.length).trim();
                                if (afterTargeted.startsWith('-')) {
                                    return afterTargeted.substring(1).trim();
                                }
                                return afterTargeted;
                            }
                            return action;
                        });
                        
                        const uniqueActionParts = [...new Set(actionParts)];
                        const combinedParts = uniqueActionParts.join(', ');
                        const finalAction = `Targeted - ${combinedParts}`;
                        
                        if (combinedRow.ACTION_OPTION !== undefined) {
                            combinedRow.ACTION_OPTION = finalAction;
                        }
                        if (combinedRow.action_option !== undefined) {
                            combinedRow.action_option = finalAction;
                        }
                        if (combinedRow.COUNT !== undefined) {
                            combinedRow.COUNT = group.count;
                        }
                        if (combinedRow.count !== undefined) {
                            combinedRow.count = group.count;
                        }
                    }
                    
                    processedResult.push(combinedRow);
                });
                processedResult.push(...nonTargetedActions);
                processedResult.sort((a, b) => {
                    const dateA = a.LOCK_UNLOCK_REQUEST_CREATED_DATE || a.lock_unlock_request_created_date;
                    const dateB = b.LOCK_UNLOCK_REQUEST_CREATED_DATE || b.lock_unlock_request_created_date;
                    if (!dateA && !dateB) return 0;
                    if (!dateA) return 1;
                    if (!dateB) return -1;
                    const parsedDateA = new Date(dateA);
                    const parsedDateB = new Date(dateB);
                    
                    return parsedDateB - parsedDateA;
                });
            }

            const startDateFormatted = startMoment.format('MMDDYYYY');
            const endDateFormatted = endMoment.format('MMDDYYYY');
            const currentTimestamp = moment().format('YYYYMMDDHHMM');
            const filename = `OSW_vendor_action_${startDateFormatted}-${endDateFormatted}_${currentTimestamp}.csv`;
            let csvContent = '';
            
            if (processedResult.length > 0) {
                // Get column headers
                const headers = Object.keys(processedResult[0]);
                csvContent = headers.join(',') + '\n';
                processedResult.forEach(row => {
                    const values = headers.map(header => {
                        let value = row[header];
                        if (value === null || value === undefined) {
                            return '';
                        }                          
                        if (value instanceof Date) {
                            value = moment(value).format('DD-MMM-YY hh:mm A');
                        }
                        value = String(value).replace(/"/g, '""');
                        if (value.includes(',') || value.includes('\n') || value.includes('"')) {
                            value = `"${value}"`;
                        }
                        return value;
                    });
                    csvContent += values.join(',') + '\n';
                });
            } else {
                csvContent = 'No data found for the specified criteria\n';
            }

            // Set response headers for CSV download
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
            return res.status(200).send(csvContent);
        } catch (err) {
            logger.error("## Vendor Actions ## => Error: " + err.message);
            const statusCode = err.statusCode || 500;
            const message = err.message || "Internal Server Error";
            let output = {};
            let resArray = [];
            let errorObj = new error(statusCode.toString(), statusCode === 400 ? "Bad Request" : "Internal Server Error", message);
            resArray.push(errorObj);
            output.errors = resArray;
            return res.status(statusCode).json(output);
        }
    }
};
