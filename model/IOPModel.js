var IOPModel = function (pmData) {
    let pmListArray = []
    pmData.map(res => {
        pmListArray.push({
            "notify_category": res. NOTIFY_CATEGORY || ' ',
            "pm_list_name": res.PM_LIST_NAME || ' ',
            "pm_list_id": res.PM_LIST_ID || ' ',
            "frequency": res.FREQUENCY || ' ',
            "expense_proj_id": res.EXPENSE_PROJ_ID || ' ',
            "cost_center": res.COST_CENTER || ' ',
            "po_bu": res.PO_BU || ' ',
            "manager": res.MANAGER || ' ',
            "manager_id": res.MANAGER_ID || ' ',
            "po_entered_date": res.PO_ENTERED_DATE || ' ',
            "po_email_distro": res.PO_EMAIL_DISTRO || ' ',
            "buyer": res.BUYER || ' ',
            "pm_list_year" : res.PM_LIST_YEAR || ' ',
            "product_cd": res.PRODUCT_CD || ' ',
            "vendor_id": res.VENDOR_ID || ' ',
            "vendor_name": res.VENDOR_NAME || ' ',
            "market": res.MARKET || '',
            "sub_market": res.SUB_MARKET || '',
            "pm_type_id": res.PM_TYPE_ID || ' ',
            "po_status": res.PO_STATUS || ' ',
            "po_num": res.PO_NUM || ' ',
            "ps_item_id": res.PS_ITEM_ID || ' ',
            "creater": res.CREATER || ' ',
            "created_date": res.CREATED_DATE || ' ',
            "ps_poll_ind": res.PS_POLL_IND || ' ',
            "pm_list_status": res.PM_LIST_STATUS || ' ',
            "apply_pm_vendor": res.APPLY_PM_VENDOR || ' ',
            "notify_poteam": res.NOTIFY_POTEAM || ' ',
            "buyer_id": res.BUYER_ID || ' ',
            "emp_id": res.EMP_ID || ' ',
            "associated_type_id": res.ASSOCIATED_TYPE_ID || ' ',
            "vendor_email": res.VENDOR_EMAIL || ' ',
            "buyer_email": res.BUYER_EMAIL || ' ',
            "is_completed": res.IS_COMPLETED || ' ',
            "is_vendor_requested": res.IS_VENDOR_REQUESTED || ' ',
            "pm_group": res.PM_GROUP || ' ',
            "manager_email": res.MANAGER_EMAIL || ' ',
            "status_count": res.STATUS_COUNT || ' '
        })
    })
    return pmListArray
}
module.exports = IOPModel;