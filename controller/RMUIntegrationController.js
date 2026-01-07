const queryFactory = require('../dao/RMUIntegrationQueryFactory');
const error = require('../model/Error');
const { buildRequestBody } = require('../util/RMUIntegrationUtil');

function submitRegistration(url, args) {
    return new Promise((resolve, reject) => {
        restClient.post(url, args, function (data, response) {
            const dataStr = data.toString();
            let jsonData;
            try {
                jsonData = JSON.parse(dataStr);
                logger.info(`Parsed JSON response from RMU integration: ${JSON.stringify(jsonData)}`);
            } catch (e) {
                logger.error(JSON.stringify({
                    status: '500',
                    message: 'Error parsing response from RMU integration',
                    details: dataStr
                }));
                reject({
                    status: '500',
                    message: 'Error parsing response from RMU integration',
                    details: dataStr
                });
            }
            if (jsonData?.Response?.length > 0 && 'jira' in jsonData.Response[0]) {
                if (jsonData.Response[0].jira) {
                     resolve({
                        status: '200',
                        message: 'Success',
                        details: jsonData
                });
                } else {
                    reject({
                    status: '422',
                    message: 'Registration not successful',
                    details: jsonData
                });
                }
            } else {
                logger.error(JSON.stringify({
                    status: '500',
                    message: 'Server Error',
                    details: jsonData
                }));
                reject({
                    status: '500',
                    message: 'Server Error',
                    details: jsonData
                })
            }
        }, function (err) {
            logger.error(JSON.stringify({
                status: err.status || '500',
                message: err.message || 'Internal Server Error',
                details: err.details || 'No details available'
            }));
            reject({
                    status: '500',
                    message: 'Server Error',
                    details: 'Internal Server Error'
                });
        });
    });
}

function executeQuery(query, params) {
    return new Promise((resolve, reject) => {
        oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
            if (err) {
                reject(new error("500", "Internal Server Error", "Error while saving the HPOV registration data "));
            } else {
                resolve({ result, outBinds, rowsAffected });
            }
        }, { autoCommit: true, rollbackNeeded: true });
    });
}
module.exports = {
    createHPOVRegistration: async function (req, res) {
        let queryId = 'createHPOVRegistration';
        let query = queryFactory.fetchQuery(queryId);
        if (!query) {
            return res.status(500).send(error.createError('Query not found for ID: ' + queryId));
        }
        let reqBody = req.body;
        logger.info(`Request body for HPOV registration: ${JSON.stringify(reqBody)}`);
        let { siteUnid, spmProjectId } = reqBody;
        if (!siteUnid || !spmProjectId) {
            logger.error(`Invalid request data - missing required fields (siteUnid: ${siteUnid}, spmProjectId: ${spmProjectId})`);
            return res.status(400).json({
                statusCode: 400,
                message: 'Invalid request data - missing required fields (siteUnid, spmProjectId)',
                data: null
            });
        }
        let output;
        let requestBody = buildRequestBody(reqBody);
    
        try {
            try{
            let url = config.rmuRegistrationBaseUrl + config.rmuRegistrationEndPoint
            let args = {
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                },
                data: requestBody
            };
            output = await submitRegistration(url, args);
        } catch (err) {
            logger.error(JSON.stringify({
                status: err.status || '500',
                message: err.message || 'Internal Server Error',
                details: err.details || JSON.stringify(err, Object.getOwnPropertyNames(err))
            }));
            output = {
                status: err.status || '500',
                message: err.message || 'Internal Server Error',
                details: err.details || JSON.stringify(err, Object.getOwnPropertyNames(err))
            };
        }finally {
            for (let device of reqBody.hpovDeviceRegistration.hpovDevices) {
                let params = {
                    spm_project_id: reqBody.spmProjectId,
                    request_category: reqBody.hpovDeviceRegistration.requestCategory,
                    request_application: reqBody.hpovDeviceRegistration.requestApplication,
                    site_unid: reqBody.siteUnid,
                    request_type: reqBody.hpovDeviceRegistration.requestorType,
                    rmu_device_name: device.deviceId,
                    rmu_device_ip: device.ipAddress,
                    registration_request: JSON.stringify(requestBody),
                    registration_response: JSON.stringify(output || {'message': 'No response details, please check logs'}),
                    created_by: reqBody.hpovDeviceRegistration.vendorId
                };
                await executeQuery(query, params);
                logger.info("Inserting the HPOV registration request data");
            }
        }
        if(output?.status=='200') {
            return res.status(200).json({
                "status": output.status || "200",
                "message": output.message || "Success",
                "details": output.details || "RMU registration successful"})
            }
                return res.status(500).json({
                "status": output.status || "500",
                "message": output.message || "Internal Server Error",
                "errors": output.details || "No details provided"})
        } catch (err) {
            logger.error(JSON.stringify({
                status: err.status || '500',
                message: err.message || 'Internal Server Error',
                details: JSON.stringify(err, Object.getOwnPropertyNames(err))
            }));
            return res.status(500).json({
                status: err.status || '500',
                message: err.message || 'Internal Server Error',
                details: JSON.stringify(err, Object.getOwnPropertyNames(err))
            });
        }
    }
}

