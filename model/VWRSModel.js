var _ = require('lodash');
var util = require('util');

var VWRSModel = function (obj) {
    if (obj === undefined) return construct();
    var resArray = new Array();
    for (let i = 0; i < obj.length; i++) {
        let o = {};
        o.workorder_id = obj[i].workorder_id;
        o.work_type = obj[i].work_type;
        o.work_scope = obj[i].work_scope;
        o.requested_by = obj[i].requested_by;
        o.requested_by_name = obj[i].requested_by_name;
        o.requested_date = obj[i].requested_date;
        o.work_order_appr_status = obj[i].work_order_appr_status;
        o.work_order_appr_by = obj[i].work_order_appr_by;
        o.work_order_appr_date = (obj[i].work_order_appr_date) ? new Date(obj[i].work_order_appr_date) : "";
        o.approved_by_name = obj[i].approved_by_name;
        o.area = obj[i].area;
        o.region = obj[i].region;
        o.market = obj[i].market;
        o.vendor_name = obj[i].vendor_name;
        o.workorder_status = obj[i].workorder_status;
        o.next_step = obj[i].next_step;
        o.po_number = obj[i].po_number || obj[i].s4_po_number;
        o.po_status = obj[i].po_status;
        o.po_rcpt_status = obj[i].po_received_status;
        o.approved_total = obj[i].approved_total;
        o.bypass_approval = obj[i].bypass_approval;
        o.bypass_quotes = obj[i].bypass_quotes;
        o.work_due_date = obj[i].work_due_date;
        o.vendor_status = obj[i].vendor_status;
        o.vendor_status_by = obj[i].vendor_status_by;
        o.vendor_status_date = obj[i].vendor_status_date;
        o.work_award_date = obj[i].work_award_date;
        o.priority = obj[i].priority;
        o.meta_universalid = obj[i].meta_universalid;
        o.site_type = obj[i].site_type;
        o.work_accepted_date = obj[i].work_accepted_date;
        o.work_completed_date = obj[i].work_completed_date;
        o.work_declined_date = obj[i].work_declined_date;
        o.work_declined_by = obj[i].work_declined_by;
        o.work_declined_count = obj[i].work_declined_count;
        o.funding_declined_by = obj[i].funding_declined_by;
        o.funding_declined_date = obj[i].funding_declined_date;
        o.mdg_id = obj[i].mdg_id;
        o.locus_id = obj[i].locus_id;
        o.quote_statuses = obj[i].quote_statuses;
        o.site_id = obj[i].site_id;
        o.site_name = obj[i].site_name;
        o.switch = obj[i].switch;
        o.site_unid = obj[i].site_unid;
        o.tech_id = obj[i].tech_id;
        o.techmanager_id = obj[i].techmanager_id;
        o.techdirector_id = obj[i].techdirector_id;
        o.techmanager_name = obj[i].techmanager_name;
        o.sitemanager_name = obj[i].sitemanager_name;
        o.covid19_restricted = obj[i].covid19_restricted;
        o.quoteitems = obj[i].quoteitems;
        o.is_donor = obj[i].is_donor;
        o.is_hazardous_site = obj[i].is_hazardous_site === '1' || obj[i].is_hazardous_site === 1;
        o.hazard_type = obj[i].hazard_type;
        o.hazard_justification = obj[i].hazard_justification;
        o.trouble_ticket_details = obj[i].trouble_ticket_details;
        resArray.push(o);
    }

    return resArray;
};

var construct = function () {
};

module.exports = VWRSModel;
