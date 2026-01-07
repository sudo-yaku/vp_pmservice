var ProcedureQueryMap ={
    'createHPOVRegistration': `INSERT INTO rmu_registration_audit (
                                spm_project_id,
                                request_category,
                                request_application,
                                site_unid,
                                request_type,
                                rmu_device_name,
                                rmu_device_ip,
                                registration_request,
                                registration_response,
                                created_on,
                                created_by
                            ) VALUES (
                                :spm_project_id,
                                :request_category,
                                :request_application,
                                :site_unid,
                                :request_type,
                                :rmu_device_name,
                                :rmu_device_ip,
                                :registration_request,
                                :registration_response,
                                SYSDATE,
                                :created_by
)`
}
let keyQueryId;
QueryFactory = function () { }

QueryFactory.prototype.fetchQuery = function (queryId) {
	this.keyQueryId = queryId;
	return ProcedureQueryMap[queryId];
}

module.exports = new QueryFactory();
