let unique_associated_type_id_list = [];
let poIdMapper = {};
let reqType = null;
var moment = require('moment');


//in iop controller after getPMlistsNames, get data based on po_bu's(bulk po) => let request_po_bu_list = data.createList.pmList.po_bu.split(','), isTowerPM ? request_po_bu_list.push('NTGKM'): null;
//map sites data with companyCode, company_po_bu by the above returend data
//if any sites mismatches throw error
//for NNDU4 sites map the description, company_po_bu value like 'NNDU4_<company_po_bu>'

//in pmList model file
//split based on company code
//split based on po_bu
//if len>360..split each set based on existing logic
//for tower sites, split NNDU4 sites

//scenarios
// list creation hvac,gen
// FE_Grouped
//list with mutiple company codes, same po_bu
//list with go95
//list with twr inpection, data+ nndu4
//list with bulk po repairs=>multi po_bu's
//list that has a sites totally different for selected po_bu //error scenario

//decription, po_item_desctiption info needs to be removed

var createPMList = function (data, poReferenceName, status, requestPO, isFEGrouped = false, pmListNamesArray = []) {
    try {
        //initializing params
        let itemsLength = (data && data.createList && data.createList.siteOrSwitchList) ? data.createList.siteOrSwitchList.length : 0;
        let [noOfBatches, pmBatchSize] = [1, 0];
        let maxBatchSize = config.PMList.batchSize; //360;
        reqType = null;

        let pmListData = data.createList.pmList;
        let sitesData = data.createList.siteOrSwitchList;
        let splitUpMapper = {};

        //initializing vars to store required values into a array
        let batchesArray = [];
        let compny_codes_array = [];
        let noOfBatchesArray = [];
        let sitesArray = [];
        let pmList_status_array = [];

        //for GO95 pmlists, only single batch is needed
        if (poReferenceName.includes('GO95') || (data.createList.pmList.ps_item_id == 'EXP-TWRINSP-CELL' && data.createList.pmList.pm_type.includes('GO95'))) {
            pmBatchSize = data.createList.siteOrSwitchList.length
            noOfBatchesArray = [1]
            noOfBatches = 0
            sitesArray = data.createList.siteOrSwitchList;
            batchesArray = [pmBatchSize]
        } else {
            // map sites data by companycode 
            data.createList.siteOrSwitchList.forEach(i => {
                if (splitUpMapper[i['companyCode']]) {
                        splitUpMapper[i['companyCode']].push(i)
                   
                } else {
                    splitUpMapper[i['companyCode']] = {};
                    splitUpMapper[i['companyCode']] = [i];
                }
            })

            /**
             * Code to merge mismatched sites to first valid pmList in splitUpMapper object
             * This change is added to support mismatched sites syncup.
             */
            // let tempCompanyCode = Object.keys(splitUpMapper).find(i => i != '0');
            // if (splitUpMapper['0']) {
            //     const tempMismatched = { ...splitUpMapper['0'] };
            //     const tempBu = Object.keys(tempMismatched)[0];
            //     delete splitUpMapper['0'];

            //     let sites = tempMismatched[tempBu].map(i => {
            //         return { ...i, 'companyCode': tempCompanyCode }
            //     })
            //     splitUpMapper[tempCompanyCode][tempBu] = splitUpMapper[tempCompanyCode][tempBu] ? [...splitUpMapper[tempCompanyCode][tempBu], ...sites] : sites;
            // }
            /**
             * EOL
             */

            Object.keys(splitUpMapper).forEach(code => {
                    // resetting vars to default values
                    noOfBatches = 1;
                    pmBatchSize = 0;

                    itemsLength = splitUpMapper[code].length;//sites length
                    sitesArray.push(...splitUpMapper[code])

                    //get normalized noOfBatches, pmBatchSize values for each sites set
                    if (itemsLength > maxBatchSize) {
                        while (!pmBatchSize) {
                            noOfBatches = noOfBatches + 1;
                            let newBatchSize = Math.ceil(itemsLength / noOfBatches);
                            if (newBatchSize < maxBatchSize) {
                                pmBatchSize = newBatchSize;
                            }
                        }
                    } else {
                        pmBatchSize = itemsLength;
                    }

                    noOfBatchesArray.push(noOfBatches)

                    // calculate batches count, for a sites set
                    while (itemsLength) {
                        if (itemsLength > pmBatchSize) {
                            batchesArray.push(pmBatchSize);
                            itemsLength -= pmBatchSize;
                        } else {
                            batchesArray.push(itemsLength);
                            itemsLength = 0;
                        }
                        
                        compny_codes_array.push(code)
                        // pmList_status_array.push(code == '0' ? 'MISMATCHED' : null)
                    }
            })
        }

        // after looping all sites based on companyCode, we calculated noOfBatchesArray.
        // Now need to calculate total no of batches, so intializing it to 0
        noOfBatches = 0;

        noOfBatchesArray.forEach(i => noOfBatches += i)
        if (sitesArray.length) {
            data.createList.siteOrSwitchList = sitesArray;
        }

        unique_associated_type_id_list = [];
        if (pmPOTypeRefData.length > 0) {
            pmPOTypeRefData.forEach(i => {
                let val = '';
                if (i.PO_GROUP == 'PM') {
                    val = i.PO_ITEM_ID;
                }
                if (i.PO_GROUP == 'REPAIR') {
                    val = i.CHILD_ITEM_ID;
                    if (poIdMapper['REPAIR_ID_MAPPER']) {
                        poIdMapper['REPAIR_ID_MAPPER'][i.CHILD_ITEM_ID] = i.CHILD_PM_TYPE_ID
                    } else {
                        poIdMapper['REPAIR_ID_MAPPER'] = {};
                        poIdMapper['REPAIR_ID_MAPPER'][i.CHILD_ITEM_ID] = i.CHILD_PM_TYPE_ID
                    }
                }
                if (poIdMapper[i.PO_GROUP]) {
                    if (!poIdMapper[i.PO_GROUP].includes(val)) {
                        poIdMapper[i.PO_GROUP].push(val);
                    }
                } else {
                    poIdMapper[i.PO_GROUP] = [val];
                }
            })
        }
        let companyCodes =  Object.keys(splitUpMapper).length >0 ?  Object.keys(splitUpMapper) : []
        this.list = {
            pmListItemArray: new pmListItemArray(data.createList).pmListItemsArrayData,
            pmListArray: new pmListArray(data.createList.pmList,compny_codes_array, poReferenceName, status, requestPO, noOfBatches, pmListNamesArray, pmList_status_array).pmListArrayData,
            batchSize: pmBatchSize,
            batchesArray
        };

    } catch (error) {
        logger.info('Error while processing create request', error)
        this.list = {
            pmListArray: [],
            pmListItemArray: [],
            batchSize: 0,
            error
        };
    }
}

var pmListArray = function (data,companyCodes, poReferenceName, status, requestPO, noOfBatches, pmListNamesArray, pmList_status_array) {
    this.pmListArrayData = [];
    let pmListArray = [];

    let PM_LIST_NAME = [];
    let PM_LIST_YEAR = [];
    let PM_TYPE = [];
    let FREQUENCY = [];
    let MARKET = [];
    let SUB_MARKET = [];
    let PM_GROUP = [];
    let PM_MANAGER = [];
    let PM_MANAGER_ID = [];
    let LOCATION_TYPE = [];
    let PS_ITEM_ID = [];
    let BUYER = [];
    let CREATER = [];
    let APPROVER = [];
    let VENDOR_ID = [];
    let VENDOR_NAME = [];
    let VENDOR_PSID = [];
    let PO_BU = [];
    let COST_CENTER = [];
    let PRODUCT_CD = [];
    let EXPENSE_PROJ_ID = [];
    let PO_EMAIL_DISTRO = [];
    let PO_NUM = [];
    let PM_LIST_STATUS = [];
    let PS_POLL_IND = [];
    let NOTIFY_POTEAM = [];
    let PO_ENTERED_DATE = [];
    let APPLY_PM_VENDOR = [];
    let PO_STATUS = [];
    let BUYER_ID = [];
    let EMP_ID = [];
    let ENTERPRISE_ID = [];
    let modifiedBy_EID=[];
    let createdBy_EID=[];
    let WBS_ELEMENT = [];
    let MMID = [];
    let IS_COMPLETED = [];
    let IS_VENDOR_REQUESTED = [];
    let BUYER_EMAIL = [];
    let MANAGER_EMAIL = [];
    let VENDOR_EMAIL = [];
    let CREATOR_EMAIL = [];
    let VENDOR_MDGID = [];
    let PM_COMPANY_CODE = [];
    let IS_CREATED_BY_FE = [];
    let ASSOCIATED_TYPE_ID = [];

    if (data.manager_id.toLowerCase() == 'collja') {
        data.po_email_distro = 'EastTriStateCPAOpsRequest@Verizonwireless.com'
    }

    let filteredNamesList = pmListNamesArray.filter(name => name.indexOf(poReferenceName.substr(0, poReferenceName.lastIndexOf('-'))) > -1)
    for (let batchNum = 1; batchNum < noOfBatches + 1; batchNum++) {
        let tempBatchNum = batchNum
        let isValidPMlist = false;
        let buyerYearString = poReferenceName.substr(poReferenceName.lastIndexOf('-'), poReferenceName.length)
        let poRefName = poReferenceName.substr(0, poReferenceName.lastIndexOf('-'));

        while (!isValidPMlist) {
            let tempRefName = poRefName + tempBatchNum + '' + buyerYearString
            if (data.pm_type == 'GO95') {
                tempRefName = poReferenceName + tempBatchNum;
            }

            if (filteredNamesList.find(i => i == tempRefName)) {
                tempBatchNum += 1
            } else {
                isValidPMlist = true
                poRefName = tempRefName;
                filteredNamesList.push(tempRefName)
            }
        }
        PM_LIST_NAME.push((poReferenceName) ? poRefName : null);
        PM_LIST_YEAR.push((data.pm_list_year) ? data.pm_list_year : null);
        PM_TYPE.push(data.pm_type ? data.pm_type : null);
        FREQUENCY.push(data.frequency ? data.frequency : null);
        MARKET.push(data.market ? data.market : null);
        SUB_MARKET.push(data.sub_market ? data.sub_market : null);
        PM_GROUP.push(data.pm_group ? data.pm_group : null);
        PM_MANAGER.push(data.manager ? data.manager : null);
        PM_MANAGER_ID.push(data.manager_id ? data.manager_id : null);
        LOCATION_TYPE.push(data.location_type ? data.location_type : null);
        PS_ITEM_ID.push(data.ps_item_id ? data.ps_item_id : null);
        BUYER.push(data.buyer ? data.buyer : null);
        CREATER.push(data.creator ? data.creator : null);
        APPROVER.push(data.approver ? data.approver : null);
        VENDOR_ID.push(data.vendor_id ? data.vendor_id : null);
        VENDOR_NAME.push(data.vendor_name ? data.vendor_name : null);
        VENDOR_PSID.push(data.vendor_psid ? data.vendor_psid : null);
        PO_BU.push(null);
        COST_CENTER.push(data.cost_center ? data.cost_center : null);
        PRODUCT_CD.push(data.product_cd ? data.product_cd : null);
        EXPENSE_PROJ_ID.push(data.expense_proj_id ? data.expense_proj_id : null);
        PO_EMAIL_DISTRO.push(data.po_email_distro ? data.po_email_distro : null);
        PO_NUM.push(data.po_num ? data.po_num : null);
        PM_LIST_STATUS.push(status ? (pmList_status_array[batchNum - 1] ? pmList_status_array[batchNum - 1] : status) : (pmList_status_array[batchNum - 1] ? pmList_status_array[batchNum - 1] : data.pm_list_status));
        PS_POLL_IND.push(data.ps_poll_ind ? data.ps_poll_ind : null);
        NOTIFY_POTEAM.push(requestPO ? 'Y' : 'N');
        PO_ENTERED_DATE.push(data.po_entered_date ? data.po_entered_date : null);
        APPLY_PM_VENDOR.push(data.apply_pm_vendor ? data.apply_pm_vendor : 'N');
        PO_STATUS.push(null);
        BUYER_ID.push(data.buyer_id ? data.buyer_id : null);
        EMP_ID.push(data.emp_id ? data.emp_id : null);
        ENTERPRISE_ID.push(data.enterprise_id ? data.enterprise_id : null);
        createdBy_EID.push(data.createdBy_EID ? data.createdBy_EID : null);
        modifiedBy_EID.push(data.modifiedBy_EID ? data.modifiedBy_EID : null);
        MMID.push(data.mmid ? data.mmid : null);
        WBS_ELEMENT.push(data.wbs_element ? data.wbs_element : null);
        IS_COMPLETED.push((data.is_list_completed && data.is_list_completed == 'Y') ? 'Y' : 'N');
        IS_VENDOR_REQUESTED.push((data.is_vendor_requested && data.is_vendor_requested == 'Y') ? 'Y' : 'N');
        BUYER_EMAIL.push(data.buyer_email ? data.buyer_email : null);
        MANAGER_EMAIL.push(data.manager_email ? data.manager_email : null);
        VENDOR_EMAIL.push(data.vendor_email ? data.vendor_email : null);
        CREATOR_EMAIL.push(data.creator_email ? data.creator_email : null);
        VENDOR_MDGID.push(data.vendor_mdgid ? data.vendor_mdgid : null);
        PM_COMPANY_CODE.push(companyCodes.length > 0 ? companyCodes[batchNum-1] : null);
        IS_CREATED_BY_FE.push(data.is_created_by_fe ? data.is_created_by_fe : 'N')
        ASSOCIATED_TYPE_ID.push((data.associated_type_id && data.associated_type_id.length > 0) ? data.associated_type_id.join(',') : unique_associated_type_id_list.join(','));
    }

    this.pmListArrayData = {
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
        NOTIFY_POTEAM,
        PO_ENTERED_DATE,
        APPLY_PM_VENDOR,
        PO_STATUS,
        BUYER_ID,
        EMP_ID,
        ENTERPRISE_ID,
        createdBy_EID,
        modifiedBy_EID,
        MMID,
        WBS_ELEMENT,
        IS_COMPLETED,
        IS_VENDOR_REQUESTED,
        BUYER_EMAIL,
        MANAGER_EMAIL,
        VENDOR_EMAIL,
        CREATOR_EMAIL,
        VENDOR_MDGID,
        PM_COMPANY_CODE,
        IS_CREATED_BY_FE,
        ASSOCIATED_TYPE_ID
    };
}

var pmListItemArray = function (data) {
    this.pmListItemsArrayData = [];
    let pmListData = []

    let PM_LOCATION_NAME = [],
        PM_LOCATION_STATUS = [],
        PM_LOCATION_UNID = [],
        PS_LOCATION_ID = [],
        LOCUS_ID = [],
        ITEM_MMID = [],
        PM_EQUIPMENT_MAKER = [],
        PM_LOCATION_ONAIR_DATE = [],
        PM_LOCATION_CALLOUTZONE = [],
        SWITCH_NAME = [],
        LOCATION_MANAGER = [],
        LOCATION_MANAGER_ID = [];
    FIELDENGINEER = [],
        FIELDENGINEER_ID = [];
    PM_COST = [],
        LOCATION_PRIORITY = [],
        EQUIPMENT_STATUS = [],
        PM_ITEM_START_DATE = [],
        DEFAULT_DUEDATE = [],
        PM_INTERVAL = [],
        LAST_PM_COMPLETEDDATE = [],
        PM_ITEM_DUE_DATE = [],
        PM_ITEM_STATUS = [],
        DEFAULT_PM_VENDOR_ID = [],
        DEFAULT_PM_VENDOR_NAME = [],
        INCLUDED_IN_PMLIST = [],
        PO_ITEM_ID = [],
        MDG_ID = [],
        DESCRIPTION = [],
        TOTAL_COST = [],
        SCHEDULED_DATE = [],
        PO_ITEM_DESCRIPTION = [];
    EQUIPMENT_UNID = [];
    FIRE_ZONE_SECTOR = [];
    COMPANY_CODE = [];
    INSPECTION_TYPE = [];

    for (let ind = 0; ind < (data.siteOrSwitchList.length); ind++) {
        let listItem = data.siteOrSwitchList[ind];
        if (ind == 0) {
            reqType = 'PM'
            if (poIdMapper.REPAIR.includes(listItem.po_item_id)) {
                reqType = 'REPAIR'
            }
        }
        PM_LOCATION_NAME.push(listItem.name ? listItem.name : null);
        PM_LOCATION_STATUS.push(listItem.status ? listItem.status : null);
        PM_LOCATION_UNID.push(listItem.unid ? listItem.unid : null);
        PS_LOCATION_ID.push(listItem.ps_loc_id ? listItem.ps_loc_id : null);
        LOCUS_ID.push(listItem.locus_id ? listItem.locus_id : null);
        ITEM_MMID.push(listItem.mmid ? listItem.mmid : null);
        PM_EQUIPMENT_MAKER.push(listItem.manufacturer ? listItem.manufacturer : null);
        PM_LOCATION_ONAIR_DATE.push(listItem.soa ? listItem.soa : null);
        PM_LOCATION_CALLOUTZONE.push(listItem.site_callout_zone ? listItem.site_callout_zone : null);
        SWITCH_NAME.push(listItem.switch_name ? listItem.switch_name : null);
        LOCATION_MANAGER.push(listItem.location_manager ? listItem.location_manager : null);
        LOCATION_MANAGER_ID.push(listItem.location_manager_id ? listItem.location_manager_id : null);
        FIELDENGINEER.push(listItem.fe ? listItem.fe : null);
        FIELDENGINEER_ID.push(listItem.fe_id ? listItem.fe_id : null);
        PM_COST.push(listItem.pm_cost ? listItem.pm_cost + '' : null);
        (listItem.site_priority + '' == '3') ? listItem.site_priority = 'LOW' : (listItem.site_priority + '' == '2') ? listItem.site_priority = 'MEDIUM' : (listItem.site_priority + '' == '1') ? listItem.site_priority = 'HIGH' : listItem.site_priority = '';
        LOCATION_PRIORITY.push(listItem.site_priority ? listItem.site_priority + '' : null);
        (listItem.equipment_status + '' == '-1') ? listItem.equipment_status = 'OPERATIONAL' : (listItem.equipment_status + '' == '1') ? listItem.equipment_status = 'NON OPERATIONAL' : listItem.equipment_status = ''
        EQUIPMENT_STATUS.push(listItem.equipment_status ? listItem.equipment_status + '' : null);
        PM_ITEM_START_DATE.push(listItem.pm_item_start_date ? listItem.pm_item_start_date : null);
        DEFAULT_DUEDATE.push(listItem.default_duedate ? listItem.default_duedate : null);
        PM_INTERVAL.push(listItem.pm_interval ? listItem.pm_interval : null);
        LAST_PM_COMPLETEDDATE.push(listItem.last_pm_completeddate ? listItem.last_pm_completeddate : null);
        PM_ITEM_DUE_DATE.push(listItem.pm_item_due_date ? listItem.pm_item_due_date : null);
        PM_ITEM_STATUS.push(listItem.pm_item_status ? listItem.pm_item_status : 'DRAFT');
        DEFAULT_PM_VENDOR_ID.push(listItem.default_pm_vendor_id ? listItem.default_pm_vendor_id : null);
        DEFAULT_PM_VENDOR_NAME.push(listItem.default_pm_vendor_name ? listItem.default_pm_vendor_name : null);
        INCLUDED_IN_PMLIST.push(listItem.included_in_pmlist ? listItem.included_in_pmlist : null);
        if (reqType == 'REPAIR') {
            if (listItem.description) {
                let nameVal = listItem.name.split('^');
                nameVal = nameVal[nameVal.length - 1];
                let tempScheduled_date = listItem.scheduled_date ? moment(listItem.scheduled_date, 'DD/MM/YYYY').format('MM/DD/YYYY') : null;

                listItem.description = listItem.description + '-' + tempScheduled_date
            }
            if (poIdMapper.REPAIR.includes(listItem.po_item_id)) {
                PO_ITEM_ID.push(listItem.po_item_id ? listItem.po_item_id : null);
                if (!unique_associated_type_id_list.includes(poIdMapper['REPAIR_ID_MAPPER'][listItem.po_item_id])) {
                    let idVal = listItem.po_item_id;
                    unique_associated_type_id_list.push(poIdMapper['REPAIR_ID_MAPPER'][idVal])
                }

            } else {
                throw 'Invalid PO_ITEM_ID for a site with group as ' + reqType;
            }
        } else {
            PO_ITEM_ID.push(listItem.ps_item_id ? listItem.ps_item_id : (data.pmList.ps_item_id ? data.pmList.ps_item_id : null));
        }

        MDG_ID.push(listItem.mdg_id ? listItem.mdg_id : null);
        DESCRIPTION.push(listItem.description ? listItem.description : null);
        TOTAL_COST.push(listItem.total_cost ? listItem.total_cost : null);
        SCHEDULED_DATE.push(listItem.scheduled_date ? listItem.scheduled_date : null);
        PO_ITEM_DESCRIPTION.push(listItem.po_item_description ? listItem.po_item_description : 'PM');
        EQUIPMENT_UNID.push(listItem.equipmetUniqId ? listItem.equipmetUniqId : null);
        FIRE_ZONE_SECTOR.push(listItem.fire_zone_sector ? listItem.fire_zone_sector : null);
        COMPANY_CODE.push(listItem.companyCode ? listItem.companyCode + '' : null);
        INSPECTION_TYPE.push(listItem.inspection_type ? listItem.inspection_type : null)
    };

    this.pmListItemsArrayData = {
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
        COMPANY_CODE
    };
}

let poBuSortedArray = function (data) {
    let pobuMap = {}
    data.forEach(i => pobuMap[i.description] ? pobuMap[i.description].push(i) : pobuMap[i.description] = [i])
    return Object.values(pobuMap).sort((a, b) => b.length - a.length);
}

module.exports = createPMList;
