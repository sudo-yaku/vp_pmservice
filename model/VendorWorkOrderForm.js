var _= require('lodash');
var error = require(rootdir+'/model/Error');

var vendorWorkOrderForm = function(request){
    
    this.method = request.method; 
    var requestBody = request.body.vendor_wo;
    this.id = requestBody.vendor_wo_unid;
    this.userId = requestBody.userid;
    this.formData = {};
    this.formData.vendor_status_comments = (requestBody.vendor_status_comments) ? requestBody.vendor_status_comments : "";
    this.formData.vendor_status = (requestBody.vendor_status) ? requestBody.vendor_status : "";
};

vendorWorkOrderForm.prototype.validate = function () {
    var errors = new Array();

    if (_.isEmpty(this.id) || this.id == 'undefined' || this.id == 'null') {
        err = new error("400", "Workorder Unid mandatory", "Workorder Unid is mandatory");
        errors.push(err);
    }

    if (_.isEmpty(this.userId) || this.userId == 'undefined' || this.userId == 'null') {
        err = new error("400", "User id Required", "User id is required");
        errors.push(err);
    }
    return errors;
}

vendorWorkOrderForm.prototype.getUpdateParams = function(){
    var args = {};
    
    var headers = {};
    headers["Content-Type"] = "application/json";
    headers.Accept = "application/json";
    headers.IOPUSERID = this.userId;
    headers.Authorization = config.app.authHeader;
    
    var data = {};
    data.action = this.method;
    if(routeToIop != "Y"){
    data.recordtype = "c2vendorworkorder";
    data.recordkeys = {"meta_universalid" : this.id};
    }
    data.retrieve = "workorder_id";
    
    data.data = this.formData;
    args.data = data;
    args.headers = headers;
    return args;
}


module.exports = vendorWorkOrderForm;
