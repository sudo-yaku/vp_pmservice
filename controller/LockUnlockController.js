var queryFactory = require( '../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb = require('oracledb');
var rp = require('request-promise');

const FAST_LOCKUNLOCK_URLS = {
    'createLockReq': '/fastdashboard/lock/create/vp/request',
    'unLockReq': '/fastdashboard/unlock/vp/:lock_unlock_request_id/request',
    'getLockReqNotes': '/fastdashboard/lock/:lock_unlock_request_id/notes',
    'addNewNoteToLockReq': '/fastdashboard/lock/:lock_unlock_request_id/notes',
    'addAttachments': '/fastdashboard/lock/:lock_unlock_request_id/attachments',
    'getAttachments': '/fastdashboard/lock/:lock_unlock_request_id/attachments',
    'downloadAttachment':'/fastdashboard/attachment/:attachment_id',
    "getLockReqDetails": '/fastdashboard/lock/:lock_unlock_request_id/details',
    'getEnodeBDetails':'/fastdashboard/lock/cell/:site_unid/list',
    'updateLockStatus': '/fastdashboard/lock/vp/:lock_unlock_request_id/request'
}

module.exports = {
    addAttachmentsToLockRequest: function (req, res, next) {
		logger.info("## Lock Unlock ## => adding attachments to reqId :");
        let lockReqId = req.query.id || null;
		let output = {};
		let resArray = new Array();

        if (_.isEmpty(lockReqId) || lockReqId == 'undefined' || lockReqId == 'null') {
            logger.debug("## IOP ## => Required field lockReqId cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field lockReqId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

		var url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.addAttachments.replace(':lock_unlock_request_id',lockReqId);
		var args = {
            data:  req.body.attachmentreqBody ,
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Content-Type": "application/json"
			}
		};
        logger.info("## Lock/Unlock ## => URL :", url);

        restClient.post(url, args, function (data, response) {
            logger.info("## Lock/Unlock ## => Attachment Data inserted :");
            logger.debug(`## Lock/Unlock ## => attachment inserted for requestId : ${lockReqId}`);
            let attachemntsData = data;
            return res.status(200).json(attachemntsData);
		}, function (err) {
			logger.debug("## Lock/Unlock ## => Something went wrong while adding attachment ");
			let err1 = new error("500", "Internal server error", "Internal server error occured while inserting attachment");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
    addNotesToLockRequest: function (req, res, next) {
		logger.info("## Lock Unlock ## => add notes to lock reqId :");
        let lockReqId = req.query.id || null;
		let output = {};
		let resArray = new Array();

        if (_.isEmpty(lockReqId) || lockReqId == 'undefined' || lockReqId == 'null') {
            logger.info("## IOP ## => Required field lockReqId cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field lockReqId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let workedBy = req.body.notesAddedBy
        let user_id = workedBy && workedBy.user_id
        let phone = workedBy && workedBy.phone
    async.series([
        (callback) => {
	        var url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.addNewNoteToLockReq.replace(':lock_unlock_request_id',lockReqId);
	        var args = {
                data:  req.body.notesreqBody,
	        	parameters: {},
	        	headers: {
	        		"Accept": "application/json",
	        		"Content-Type": "application/json"
	        	}
	        };
            logger.info("## Lock/Unlock ## => URL :" + url);
            
            restClient.post(url, args, function (data, response) {
                logger.info(`## Lock/Unlock ## => Notes data inserted for requestId : ${lockReqId}`);
                output.notesData = data;
                callback();
	        }, function (err) {
	        	logger.info("## Lock/Unlock ## => Something went wrong while inserting notes for the sector lock request" + err);
	        	let err1 = new error("500", "Internal server error", "Internal server error occured while adding notes the sector lock request");
	        	resArray.push(err1);
	        	output.errors = resArray;
                callback(err);	       
             });
        },
        (callback) => {
            // add updated person details in sector_lock_unlock table
            if(user_id && phone){
            let query = queryFactory.fetchQuery('updateSlrLastWorked');
            let lastWork = user_id + '^' + phone
            let params = { id : lockReqId, lastWork }
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("## Lock/Unlock ## => Error getting sector lock request last worked by data" + err);
                        err = new error("500", "Internal Server Error", "Error updating sector lock request last worked by data" + err);
                        resArray.push(err);
                        output.errors = resArray
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result);
                        output['updateSlrLastWorked'] = { result, outbinds, rowsAffected };
                        callback();
                    }
                }, {rollbackNeeded: true });
            }
            else{
                callback();
            }
        },
    ], (err, result) => {
        if (err) {
            output.errors = resArray;
            if(res != null) {
                return res.status(500).json(output);
            }
        } else {
            if(res != null) {
                return res.status(200).json(output.notesData);
            }
        }
    });
	},
    sectorLockComments:function(req,res,next){
        logger.info("## Lock Unlock ## => add comments to lock reqId :");
        let {lockReqId, workId, workNotes, reqSource, siteUnid, createdBy}=req.body;
        let output={}, gc_user_id = '', project_id=null, wo_id = null, vendor_phone = null, createdByName = null, vendorName = '', oswStatus = ''
        let self = this
        let addedNote = '', acknowledge = ''
        let resArray = new Array();
        let cmt_request_id= null
       async.series([
        (callback) => {
            try {
                // insert notes from iop into comments table
                logger.info("## Lock Unlock ## => insert comments to lock reqId :" + lockReqId);
                let query = queryFactory.fetchQuery('insertSectorComment');
                let params={
                    LOCK_REQ_ID:lockReqId,
                    WORK_ID:workId,
                    WORK_NOTES:workNotes,
                    REQ_SOURCE:reqSource,
                    SITE_UNID:siteUnid,
                    CREATED_BY:createdBy,
                    cmt_request_id:{ dir: oracledb.BIND_OUT, type: oracledb.NUMBER },

                }
                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                    if (err) {
                        logger.info("## Lock/Unlock ## => Error creating the sector lock comment: " + err);
                        err = new error("500", "Internal Server Error", "Error creating the sector lock comment");
                        resArray.push(err);
                        output.errors = resArray
                        callback(err);
                    }
                    else {
                        logger.info("## Lock/Unlock ## => Inserting the sector lock comment  request data");
                        logger.info(JSON.stringify(outBinds));
                        output['insertSectorComment'] = { result, outBinds, rowsAffected };
                        cmt_request_id = outBinds.cmt_request_id[0]
                        if(workNotes.toLowerCase().indexOf("sector lock initiated") >= 0 || workNotes.toLowerCase().indexOf("sector unlock initiated") >= 0) {
                            self.insertLocksFromIop(siteUnid, lockReqId, (data,err) =>{
                                if(err){logger.info("Some error occured while inserting new locks from iop for osw request id" + lockReqId)}
                                else{logger.info("Succesfully synced new locks from iop for osw request id: " + lockReqId)}
                            })
                            return res.status(200).json({'status':200,'message':'Inserted successfully','output':output})
                        } else {
                            callback();
                        }
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            } catch (err) {
                logger.info("## Lock/Unlock ## => Error creating the sector lock comment: " + err);
                let error = new error("500", "Internal Server Error", "Error creating the sector lock comment");
                resArray.push(error);
                output.errors = resArray;
                callback(error);
            }
        },
        (callback) => {
            // get lock req details from joining slr tables
            logger.info("## Lock/Unlock ## => Fetching sector lock request details ");
            let query = queryFactory.fetchQuery('getSlrNote');
                params = { id : lockReqId }
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("## Lock/Unlock ## => Error getting sector lock request details " + err);
                        err = new error("500", "Internal Server Error", "Error getting sector lock request details");
                        resArray.push(err);
                        output.errors = resArray
                        callback(err);
                    } else {
                        logger.info(outbinds, rowsAffected, result);
                        if(result.length>0){
                            gc_user_id = result[0].LAST_WORKED_BY && !result[0].LAST_WORKED_BY.includes('undefined') && result[0].LAST_WORKED_BY?.split('^')[0] !== 'null' ? result[0].LAST_WORKED_BY?.split('^')[0] : result[0].GC_USER_ID;
                            addedNote = result[0].WORK_NOTES
                            vendor_phone = result[0].LAST_WORKED_BY && !result[0].LAST_WORKED_BY.includes('undefined') && result[0].LAST_WORKED_BY?.split('^')[1] !== 'null' ? result[0].LAST_WORKED_BY?.split('^')[1] : result[0].VENDOR_PHONE;
                            result[0].SECTOR_REQUEST_TYPE == 'Breakfix' ? wo_id = result[0].WORK_ORDER_ID : project_id = result[0].WORK_ORDER_ID ;
                            output.requestDetails = {gc_user_id, project_id, wo_id, vendor_phone, addedNote}
                            createdByName = result[0].CREATED_BY,
                            oswStatus = result[0].REQUEST_STATUS,
                            vendorName = result[0].VENDOR_NAME
                            callback();
                        }
                        else{
                        logger.info("## Lock/Unlock ## => lock request details not available in VP DB");
                        callback();
                        }
                    }
                });
        },
        (callback) => {
            let work = wo_id ? ' for work order id - ' : ' for project number - ';
            let work_order_id = wo_id ? wo_id : project_id;
            let req = {};
            req.query={};
            req.query.fromInsert = true
            req.body = {
                "login_id" : gc_user_id,
                "workOrderId": wo_id,
                "projectNumber" : project_id,
                "slrNote" : addedNote + work + work_order_id
            }
            logger.info("## Lock/Unlock ## => calling api to push notifications through notify service")
            self.getUserStatus(req, res, function (data, err){
                if (data &&  data.status && data.status == 'active') {
                    logger.info("## Lock/Unlock ## =>Notified User in UI, logged in as: "+ gc_user_id)
                    acknowledge = 'UI Notified'
                    callback();
                } else {
                    let req2 = {}
                    req2.query = {
                        fromInsert : true
                    }
                    req2.body = {
                        "toPhone": vendor_phone,
                        "workNotes": addedNote,
                        "workOrderId": wo_id,
                        "projectNumber" : project_id,
                    }
                    logger.info("## Lock/Unlock ## => User is inactive, sending SLR Note through SMS")
                    // send sms if inactive
                    self.notifyTextmessage(req2, res, function (data, err) {
                        if (data) {
                            logger.info("## Lock/Unlock ## => Sending text message to " + gc_user_id)
                            acknowledge = 'SMS Notified'
                            logger.info(`## Lock/Unlock ## => SLR Text message sent succesfully to vendor phone ${vendor_phone}: ` + data.responseDetails[vendor_phone])
                            callback();
                        }
                        else {
                            logger.info('## Lock/Unlock ## => Sending text message failed as there is no vendor phone number');
                            callback();
                        }
                    })
                }
            })
        },
        (callback) => {
            // update web/sms notify from acknowledgment
            if (acknowledge !== '') {
                try {           
                logger.info("## Lock/Unlock ## => Updating sector lock notify status from acknowledgment")
                let query = queryFactory.fetchQuery('updateSlrNoteStatus');
                params = { status: acknowledge, id: cmt_request_id }
                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        logger.info("## Lock/Unlock ## => Error updating sector lock notify status" + err);
                        err = new error("500", "Internal Server Error", "Error updating sector lock notify status");
                        resArray.push(err);
                        output.errors = resArray
                        callback(err);
                    } else {
                        logger.info("## Lock/Unlock ## => Acknowledge updated successfully")
                        logger.info( rowsAffected );
                        output.message = 'Acknowledge updated successfully'
                        if (addedNote.toLowerCase().indexOf("locking failed") >= 0 && oswStatus == "AUTO") {
                            callback();
                        } else {
                            let json={ 'status': 200, 'message': 'Inserted successfully', 'output': output }
                            return res.status(200).json(json)
                        }
                    }
                }, { rollbackNeeded: true, autoCommit: true });
                     
            } catch (error) {
                logger.info("## Lock/Unlock ## => Error updating sector lock notify status" + error);
                err = new error("500", "Internal Server Error", "Error updating sector lock notify status");
                resArray.push(err);
                output.errors = resArray
                return res.status(200).json({ 'status': 200, 'message': 'Inserted successfully', 'output': output })
            }
            }
            else {
                logger.info("## Lock/Unlock ## => Notification not sent for lock_req_id: " + lockReqId)
                if (addedNote.toLowerCase().indexOf("locking failed") >= 0 && oswStatus == "AUTO") {
                    callback();
                } else {
                    return res.status(200).json({ 'status': 200, 'message': 'Inserted successfully', 'output': output })
                }
            }
        },
        (callback) => {
            // Verify the sector lock or unlock failed and update the OSW status to NEW and submit the notes
            if(addedNote.toLowerCase().indexOf("locking failed") >= 0 && oswStatus == "AUTO") {
                let payload = {
                    query: { lockReqId: lockReqId }, 
                    body: {
                        isReminderAcknowledged: null,
                        status: "NEW",
                        updated_by: vendorName,
                        work_task_notes: [addedNote]
                    }
                }                
                this.updateLockStatus(payload, null, null)
                let notes = {
                    query: { id: lockReqId }, 
                    body: {
                        notesreqBody: {
                            site_unid: siteUnid,
                            vp_req_id: lockReqId,
                            text: "VP: AUTO to NEW," + addedNote,
                            source: "VP",
                            created_by: createdByName
                        },
                        notesAddedBy: {
                            user_id: gc_user_id,
                            phone: vendor_phone
                        }
                    }
                }
                this.addNotesToLockRequest(notes, null, null)
                callback();
            } else {
                callback();
            }
        }
    ], (err, result) => {
        if (err) {
            output.errors = resArray;
            return res.status(500).json(output);
        } else {
             return res.status(200).json({'status':200,'message':'Inserted successfully','output':output})
        }
    });

    },
    notifyTextmessage: function (req, res, callback) {
		logger.info("## Lock Unlock ## => Send message :");
        let vendor_phone = req.body && req.body.toPhone || null;
        let {workOrderId, projectNumber, workNotes} = req.body;
		let output = {};
		let resArray = new Array();
        let flag = req.query && req.query.fromInsert ?  req.query.fromInsert : false
        let work = workOrderId ? 'work order' : 'project';
        let work_order_id = workOrderId ? workOrderId : projectNumber;
        
        if (_.isEmpty(vendor_phone)  || vendor_phone == 'undefined' || vendor_phone == 'null') {
            logger.info("## IOP ## => Required field toPhone cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field toPhone cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            if (flag) { return callback(null, err) }
            else {
            return res.status(400).json(output);
            }
        }
        vendor_phone = config.devDistro.sms || vendor_phone

		var url = `${config.oneNotificationEmail.smsUrl}/notification/notifyAll`
		
        var args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
                "Authorization": config.oneNotificationEmail.token
            },
            data: {
                "toPhone": [
                    vendor_phone
                ],
                "message": `Verizon FAST Notification for ${work} ${work_order_id}: ${workNotes}.\n\nDoNotReply, respond in the app.`,
                "sourceName": "IOP Vendor Portal",
                "type": "SMS"
            }
        };
        logger.info("## Lock/Unlock ## => URL :"+ url);
        restClient.post(url, args, function (data, response) {
            logger.info("## Lock/Unlock ## => Text message succesfully sent to :" + vendor_phone);
            flag ? callback(data) : res.status(200).json(data);
		}, function (err) {
			logger.info("## Lock/Unlock ## => Something went wrong while sending message " + err);
			let err1 = new error("500", "Internal server error", "Internal server error occured while sending message");
			resArray.push(err1);
			output.errors = resArray;
            if (flag) {return callback(null, err) }
            else {
                return res.status(500).json(output);
            }
		});
	},
    // api to push notifications through notify service
    getUserStatus: function (req, res, callback) {
		logger.info("## Lock Unlock ## => get user status from Notify service :");
        let login_id = req.body && req.body.login_id || null;
        let wo_id = req.body && req.body.wo_id || null;

		let output = {};
		let resArray = new Array();
        let flag = req.query && req.query.fromInsert ?  req.query.fromInsert : false
        if (_.isEmpty(login_id) || login_id == 'undefined' || login_id == 'null') {
            logger.info("## IOP ## => Required field login id cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field login id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            if (flag) {return callback(null, err) }
            else {
                return res.status(400).json(output);
            }

        }

        let url = `${config.notifyServiceUrl}/notify/addnote`;
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }, 
            data : req.body
        };
        logger.info("## Lock/Unlock ## => URL :"+ url);

        restClient.post(url, args, function (data, response) {
            logger.info("## Lock/Unlock ## => Received user status sent note to ui")
            if (data) {
                flag ? callback(data) : res.status(200).json(data)

            } else {
                logger.info("## LOCK/UNLOCK ## => error while getting user status ");
                let err = new error('500', 'Internal Server Error', "Server has not returned user status");
                resArray.push(err);
                output.errors = resArray;
                flag ? callback(null,err): res.status(500).json(output);
            }
        }, function (err) {
            logger.info("## IOP ## => error while requesting for user activity status " + err);
            let err1 = new error("500", "Internal server error", "error while getting user status");
            resArray.push(err1);
            output.errors = resArray;
            flag ? callback(null,err): res.status(500).json(output);
        });
   
	},
    
    downloadAttachment: function (req, res, next) {
		logger.info("## Lock Unlock ## => add notes to lock reqId :");
        let id = req.query.id || null;
		let output = {};
		let resArray = new Array();

        if (_.isEmpty(id) || id == 'undefined' || id == 'null') {
            logger.debug("## IOP ## => Required field lockReqId cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field lockReqId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

		var url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.downloadAttachment.replace(':attachment_id',id);
		var args = {
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Content-Type": "application/json"
			}
		};
        logger.info("## Lock/Unlock ## => URL :", url);

        restClient.get(url, args, function (data, response) {
            logger.info("## Lock/Unlock ## => Notes Data inserted :");
            logger.debug(`## Lock/Unlock ## => Notes data inserted for requestId : ${id}`);
            let base64Data = data.toString('base64');
            return res.status(200).json({attachmentData: base64Data});
		}, function (err) {
			logger.debug("## Lock/Unlock ## => Something went wrong while inserting notes for the sector lock request");
			let err1 = new error("500", "Internal server error", "Internal server error occured while adding notes the sector lock request");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	unLockSector: function (req, res, next) {
		logger.info("## Lock Unlock ## => UnLock Sector by reqId :");
        let lockReqId = req.query.id || null;
		let output = {};
		let resArray = new Array();

        if (_.isEmpty(lockReqId) || lockReqId == 'undefined' || lockReqId == 'null') {
            logger.debug("## IOP ## => Required field lockReqId cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field lockReqId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

		var url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.unLockReq.replace(':lock_unlock_request_id',lockReqId);
		var args = {
            data:  req.body.unLockreqBody ,
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Content-Type": "application/json"
			}
		};
        logger.info("## Lock/Unlock ## => URL :", url);

        restClient.post(url, args, function (data, response) {
            logger.info("## Lock/Unlock ## => Data Retrived :");
            logger.debug(`## Lock/Unlock ## => Unlocked the sector for requestId : ${lockReqId}`);
            let unlockData = data;
            return res.status(200).json(unlockData);
		}, function (err) {
			logger.debug("## Lock/Unlock ## => Something went wrong while unlocking the sector ");
			let err1 = new error("500", "Internal server error", "Internal server error occured while unlocking the sector");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
    getSectorInfo: async function (req, res, next) {
        logger.info("##Vendor portal## - getSectorInfo - Sector Info for enodebs-" + req.query.enodeb, "site unid-" + req.query.site_unid);
        let enodeb_id = req.query.enodeb;
        let site_unid = req.query.site_unid;
        let output = {};
        let resArray = new Array();
        try {
            if ( _.isEmpty(enodeb_id) || enodeb_id == 'undefined' || enodeb_id == 'null' || enodeb_id == null || enodeb_id == undefined ) {
                logger.debug("## IOP ## => Required field Enodeb cannot be null/undefined");
                let err = new error("400", "Bad Request", "Required field Enodeb cannot be null/undefined");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            let finalResult = [];
            let promiseList = await this.getSectorInfoPromisesList(enodeb_id, site_unid)
            let promisesResp = await Promise.all(promiseList);
            // logger.info("promisesResp--"+promisesResp)
            if (promisesResp && promisesResp.length > 0) {
                let failedNodesFirstRetry = []
                let failedNodesSecondRetry = [];
                await promisesResp.forEach(item => {
                    if (item.enodeb_id && item.hasOwnProperty("retry") && item.retry) {
                        failedNodesFirstRetry.push(item.enodeb_id);
                    } else {
                        finalResult.push(item)
                    }
                })
                // Retry logic First time
                if(failedNodesFirstRetry && failedNodesFirstRetry.length > 0) {
                    logger.info("## getSectorInfo ## - failedNodesFirstRetry--1st time "+failedNodesFirstRetry )
                    let promiseList = await this.getSectorInfoPromisesList(failedNodesFirstRetry.toString(), site_unid)
                    let promisesResp = await Promise.all(promiseList);
                    // logger.info("failedNodesFirstRetry-promisesResp"+promisesResp)
                    if (promisesResp && promisesResp.length > 0) {
                        failedNodesSecondRetry = []
                        await promisesResp.forEach(item => {
                            if (item.enodeb_id && item.hasOwnProperty("retry") && item.retry) {
                                failedNodesSecondRetry.push(item.enodeb_id)
                            } else {
                                finalResult.push(item)
                            }
                        })
                    }
                }
                // Retry logic Second time
                if(failedNodesSecondRetry && failedNodesSecondRetry.length > 0) {
                    logger.info("## getSectorInfo ## - failedNodesSecondRetry--2st time "+failedNodesSecondRetry )
                    let promiseList = await this.getSectorInfoPromisesList(failedNodesSecondRetry.toString(), site_unid)
                    let promisesResp = await Promise.all(promiseList);
                    // logger.info("failedNodesSecondRetry-promisesResp"+promisesResp)
                    if (promisesResp && promisesResp.length > 0) {
                        await promisesResp.forEach(item => {
                            if (item.enodeb_id && item.hasOwnProperty("retry") && item.retry) {
                                failedNodesSecondRetry.push(item.enodeb_id)
                            } else {
                                finalResult.push(item)
                            }
                        })
                    }
                }
                let combineSectors = []
                if(finalResult && finalResult.length > 0) {
                    finalResult.forEach(eachSector => {
                        if(eachSector.enodeb_id && eachSector.sectors.length) {
                            eachSector.sectors.forEach(item => {
                                let sectorObj = {
                                    ...item,
                                    enodeb_id: eachSector.enodeb_id,
                                    vendor: eachSector.vendor ? eachSector.vendor : "",
                                    enodeb_name: eachSector.enodeb_name ? eachSector.enodeb_name : ""
                                }
                                combineSectors.push(sectorObj)
                            })
                        } 
                        else {
                            let sectorObj = {
                                sector: "NA",
					            lock_status: "",
                                enodeb_id: eachSector.enodeb_id,
                                vendor: eachSector.vendor ? eachSector.vendor : "",
                                enodeb_name: eachSector.enodeb_name ? eachSector.enodeb_name : ""
                            }
                            combineSectors.push(sectorObj)
                        }
                    })
                }
                if(combineSectors.length > 0){
                    logger.info("## getSectorInfo ## - combineSectors-- "+combineSectors )
                    return res.status(200).json({ "sectors": combineSectors, "errors":null });
                } else{
                    logger.info("## getSectorInfo ## - combineSectors-No data "+failedNodesSecondRetry )
                    return res.status(200).json({ "sectors": [],"errors":"No sectors available" });
                }

            }
        } catch (error) {
            console.log("catch error", error);
            let json={ "sectors": [],"errors":"No sectors available" }
            return res.status(200).json(json);

        }
    },
    getSectorInfoPromisesList: async function (enodeb_id, site_unid) {
        let args = {
            parameters: {},
            headers: { "Accept": "application/json", "Content-Type": "application/json" }
        };
        let promiseList = [];
        let enodeBList = enodeb_id && enodeb_id != null &&  enodeb_id != undefined ? enodeb_id.split(",") : []
        let timeout = config.liveStatusAPIRetryInterval|| 10000
        if (enodeBList.length > 0) {
            for (let enodeB of enodeBList) {
                let url = config.iopServiceUrl + `/site/enodeb/${enodeB}/lockunlock/listwithlivestatus?site_unid=${site_unid}`;
                logger.info("##Sector Info##-URL-" + url);
                let promise = await new Promise((resolve, reject) => {
                    let setIntervalTimeId = setTimeout(() => {
                        logger.info("listwithlivestatus is timed out for enode --"+enodeB)
                        resolve({ sectors: [],
                            enodeb_id: enodeB,
                            vendor: "",
                            enodeb_name: "",
                            retry: true,
                            errors: [ `Timed out for enode in 10 seconds - ${enodeB}` ] })
                    }, timeout);
                    restClient.get(url, args, function (data, response) {
                        clearTimeout(setIntervalTimeId)
                        if (data && data.enodeb_id) {
                            logger.info("##Sector Info##-Get sectorInfo Response-"+JSON.stringify(data));
                            resolve(data)
                        } else {
                            logger.info("## Sector Info ## => Error while getting Sector info Enodeb data");
                            resolve({ sectors: [],
                                enodeb_id: enodeB,
                                vendor: "",
                                enodeb_name: "",
                                retry: true,
                                errors: [ `Error while getting data for - ${enodeB}` ] })
                        }
                    });
                }).catch((err) => {
                    logger.info("## Sector Info ## => catch - Error getting Sector Info " + url);
                    logger.info("## Sector Info ## => Something went wrong while getting Sector Info " + err);
                    reject({ sectors: [],
                        enodeb_id: enodeB,
                        vendor: "",
                        enodeb_name: "",
                        retry: true,
                        errors: [ `Error while getting data for - ${enodeB}` ] })
                })
                promiseList.push(promise)
            }
        }
        return promiseList;
    },
    
        createLockRequest: function (req, res, next) {
            logger.debug("## Lock/Unlock ## => Creating Lock for a Site :");
            let output = {};
            let resArray = new Array();
            let lockReq = (req.body && req.body.createReqBody) || null;
            // console.log('lockReq.replace_antenna_work', lockReq)
            let sameWorkId = false
            let createRequestData = null;
            let openslrData = null;
            let sequenceVal = 0;
    
            let existingIdData = [];
    
            if (_.isEmpty(lockReq) || lockReq == 'undefined' || lockReq == 'null') {
                logger.debug("## IOP ## => Required field market cannot be null/undefined");
                var err = new error("400", "Bad Request", "Required field market cannot be null/undefined");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
    
            // if ([0,6].includes(moment().day())) {
            //     logger.debug("## IOP ## => Requests on weekend is not allowed");
            //     var err = new error("400", "Bad Request", "FAST Business Hours are M-F, 6:00AM-5:00PM local time. If you are working outside of these hours, please contact the on-call field engineer or NMC number posted on-site");
            //     resArray.push(err);
            //     output.errors = resArray;
            //     return res.status(400).json(output);
            // }
    
    
            async.series([
                (callback) => {
                    if (lockReq.gc_info.gc_user_id != '' && lockReq.is_vendor_trained!='') {
                        let query = queryFactory.fetchQuery('updateIsVendorTrainedParam');
                        let params = {
                            IS_VENDOR_TRAINED: lockReq.is_vendor_trained,
                            OPSTRACKER_USERID: lockReq.gc_info.gc_user_id,
                        }

                        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                            if (err) {
                                err = new error("400", "Not Found", "Error updating the vendor trained attribute in vendor user info");
                                logger.debug("Error updating the vendor trained attribute in vendor user info: " + err);
                                resArray.push(err);
                                output.errors = resArray;
                                callback(err)
                            }
                            else {
                                callback();
                            }
                        }, { autoCommit: true, rollbackNeeded: true });
                    } else {
                        callback();
                    }
                },
                (callback) => {
                    let url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.createLockReq;
                    let args = {
                        data: req.body.createReqBody,
                        parameters: {},
                        headers: {
                            "Accept": "application/json",
                            "Authorization": config.app.authHeader,
                            "Content-Type": "application/json"
                        }
                    };
                    if (args.data.lock_params.length) {
                        args.data.lock_params = args.data.lock_params.map(i => { return { ...i, radio: [], lncell: [] } });
                    }
                    resArray = [];
                    openslrData = {
                        "userId":null,
                        "loginUserId": req.body.createReqBody.gc_info.gc_user_id,
                        "openSLR": false,
                        "work_id" : req.body.createReqBody.work_info.work_id
                    }
                    createRequestData = {
                        "message": null,
                        "lock_unlock_request_id": null,
                        "isError": false
                    }
                    logger.info("## Lock/Unlock ## => URL :"+ url);
                    restClient.post(url, args, function (dat, response) {
                        logger.debug("## Lock/Unlock ## => Create a Lock Request")
                        if (dat) {
                            if (dat.detail) {
                              let data =  {}
                               data.errors = []
                                data.errors.push(dat);
                                if (data && data.errors && data.errors[0].lock_unlock_request_id && (data.errors[0].detail.includes('There is a lock request already') || data.errors[0].detail.includes('There is a OSW request already'))) {
                                    openslrData = {
                                        "userId": data.errors[0].gc_info_user_id,
                                        "loginUserId": req.body.createReqBody.gc_info.gc_user_id,
                                        "openSLR": true,
                                         "work_id" : req.body.createReqBody.work_info.work_id
                                    }
                                    createRequestData = {
                                        "message": data.errors[0].detail,
                                        "lock_unlock_request_id": data.errors[0].lock_unlock_request_id,
                                        isError: true
                                    }                                
                                    resArray.push(...data.errors)
                                    callback()
                                } else {
                                    resArray.push(...data.errors)
                                    callback(data.errors)
                                }
                            }
                            else if(dat && dat.errors && dat.errors[0] && dat.errors[0].detail){
                                resArray.push(...dat.errors);
                                callback(dat.errors)
                            }
                            else {
                                output['createRequestData'] = JSON.parse(JSON.stringify(dat));
                                createRequestData = JSON.parse(JSON.stringify(dat));
                                createRequestData.isError = false
                                callback();
                            }
                        } else {
                            if(dat && dat.detail && (dat.detail.includes("There is a OSW request already") || data.errors[0].detail.includes('There is a lock request already'))){
                                let data =  {}
                                data.errors = []
                                 data.errors.push(dat);
                            if(data && data.errors && data.errors[0].lock_unlock_request_id && (data.errors[0].detail.includes('There is a lock request already') ||  data.errors[0].detail.includes('There is a OSW request already'))) {
                                createRequestData = {
                                    "message": data.errors[0].detail,
                                    "lock_unlock_request_id": data.errors[0].lock_unlock_request_id,
                                    isError: true
                                }
                                openslrData = {
                                    "userId": data.errors[0].gc_info_user_id,
                                    "loginUserId": req.body.createReqBody.gc_info.gc_user_id,
                                    "openSLR": true,
                                    "work_id" : req.body.createReqBody.work_info.work_id
                                }
                                resArray.push(...data.errors)
                                callback()
                            }} else {
                                logger.info("## LOCK/UNLOCK ## => error while requesting for lock ");
                                let err = new error('500', 'Internal Server Error', "Server has not returned createReq values");
                                resArray.push(err);
                                output.errors = resArray;
                                callback(err);
                            }
                        }
                    }, function (err) {
                        logger.debug("## IOP ## => error while requesting for lock ");
                        let err1 = new error("500", "Internal server error", "error while requesting for lock");
                        resArray.push(err1);
                        output.errors = resArray;
                        callback(err)
                    });
                },
                (callback) => {
                    let url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.getLockReqDetails.replace(':lock_unlock_request_id', createRequestData.lock_unlock_request_id);
                    let args = {
                        parameters: {},
                        headers: {
                            "Accept": "application/json",
                            "Content-Type": "application/json"
                        }
                    };
                    logger.info("## Lock/Unlock ## => URL :", url);
    
                    restClient.get(url, args, function (data, response) {
                        logger.debug("## Lock/Unlock ## => get Lock Request data")
                        if (data) {
                            if (data.errors) {
                                resArray.push(...data.errors);
                                callback(data.errors[0])
                            } else {
                                openslrData = {
                                    ...openslrData,  "open_work_id" : data.request_detail.work_info.work_id
                                }
                                          
                                let isErrorVal = createRequestData.isError
                                createRequestData = JSON.parse(JSON.stringify(data));
                                createRequestData['isError'] = createRequestData
                                if(openslrData.openSLR){
                                    if(openslrData.work_id == openslrData.open_work_id){
                                        sameWorkId = true;
                                    }
                                }
                                if(sameWorkId){
                                    createRequestData.isError = false
                                }  
                                callback();
                            }
                        } else {
                            logger.debug("## LOCK/UNLOCK ## => error while getting data for lock ");
                            let err = new error('500', 'Internal Server Error', "Server has not returned lockReq data values");
                            resArray.push(err);
                            output.errors = resArray;
                            callback(err);
                        }
                    }, function (err) {
                        logger.debug("## IOP ## => error while requesting for lock ");
                        let err1 = new error("500", "Internal server error", "error while getting data for lockReq");
                        resArray.push(err1);
                        output.errors = resArray;
                        res.status(500).json(output);
                    });
                },
                (callback) => {
                    let url = queryFactory.fetchQuery('getReqIdDatafromVP')
                    let params = {id: createRequestData.request_detail.lock_unlock_request_id}
    
                    oraUtil.execute(url, params, function (err, result, outbinds, rowsAffected) {
                        if (err) {
                            err = new error("400", "Not Found", "Error getting lock/unlock id data ");
                            logger.debug("Error getting lock/unlock id data : " + err);
                            resArray.push(err);
                            output.errors = resArray;
                            callback(err)
                        }
                        else {
                            existingIdData = [];
                            if(result.length > 0) {
                                existingIdData = result;
                            }
                            callback()
                        }
                    });
                },
                (callback) => {
                    if(existingIdData.length == 0) {
                        callback();
                    } else {
                        let url = queryFactory.fetchQuery('updateReqIdDatainVP')
                        let params = {
                            unq_id: existingIdData[0].SECTOR_REQ_UNQ_ID,
                            status: createRequestData.request_detail.status,
                            source: createRequestData.request_detail.source
                        }
    
                        oraUtil.execute(url, params, function (err, result, outbinds, rowsAffected) {
                            if (err) {
                                err = new error("400", "Not Found", "Error updating lock/unlock id data ");
                                logger.debug("Error updating lock/unlock id data : " + err);
                                resArray.push(err);
                                output.errors = resArray;
                                callback(err)
                            }
                            else {
                                callback();
                            }
                        },{ autoCommit: true, rollbackNeeded: true });
                    }
                },
                
                (callback) => {
                    if ((existingIdData.length == 0 && openslrData.openSLR == false) || (sameWorkId && existingIdData.length == 0)) {
                        let url = queryFactory.fetchQuery('getLockUnlockSeqid')
                        let params = {}
    
                        oraUtil.execute(url, params, function (err, result, outbinds, rowsAffected) {
                            if (err) {
                                err = new error("400", "Not Found", "Error getting lock/unlock id sequence ");
                                logger.debug("Error getting lock/unlock id sequence : " + err);
                                resArray.push(err);
                                output.errors = resArray;
                                callback(err)
                            }
                            else {
                                sequenceVal = result[0].NEXTVAL;
                                callback();
                            }
                        });
                    } else {
                        callback();
                    }
                },
                (callback) => {
                    if ((existingIdData.length == 0 && openslrData.openSLR == false) || (sameWorkId && existingIdData.length == 0)) {
                        let query = queryFactory.fetchQuery('insertLockRequestData');
                        let params = {
    
                            SECTOR_REQ_UNQ_ID: sequenceVal,
                            SECTOR_REQUEST_TYPE: lockReq.type,
                            WORK_REQUEST_TYPE: createRequestData.request_detail.request_type,
                            SITE_TYPE: lockReq.site_type,
                            SITE_NAME: lockReq.site_name,
                            WORK_ORDER_ID: lockReq.work_info.work_id,
                            WORK_TYPE: lockReq.work_info.work_type,
                            WORK_INFO: lockReq.work_info.work_info,
                            SITE_UNID: lockReq.site_unid,
                            SWITCH_UNID: lockReq.switch_unid,
                            MARKET: lockReq.market,
                            SUB_MARKET: lockReq.submarket,
                            INCLUDE_WORK_INFO: lockReq.include_work_info,
                            DESCRIPTION: lockReq.description,
                            GC_TECH_ID: lockReq.gc_info.gc_tech_id,
                            GC_USER_ID: lockReq.gc_info.gc_user_id,
                            VENDOR_NAME: lockReq.gc_info.name,
                            VENDOR_COMPANY: lockReq.gc_info.company,
                            VENDOR_PHONE: lockReq.gc_info.phone,
                            VENDOR_EMAIL: lockReq.gc_info.email,
                            ENODEB_ID: lockReq.lock_params.length ? lockReq.lock_params.map(i => i.enodeb).join(', ') : null,
                            SECTOR: null,
                            CARRIER: null,
                            RADIO: null,
                            NOTIFY_ADDRESS: lockReq.notify_email_address.join(','),
                            LOCK_UNLOCK_REQUEST_ID: createRequestData.request_detail.lock_unlock_request_id,
                            REQUEST_STATUS: createRequestData.request_detail.status,
                            CREATED_BY: createRequestData.request_detail.created_by,
                            SOURCE: createRequestData.request_detail.source,
                            NON_SERVICE_IMPACTING: lockReq.non_service_impacting || null,
                            IS_AUTO: lockReq.status == "AUTO" ? "Y" : "N",
                            VENDOR_ID: lockReq.vendor_id,
                            REPLACE_ANTENNA_WORK: lockReq.replace_antenna_work,
                            VENDOR_MDG_ID: lockReq.vendor_mdg_id || "",
                            NODE_VENDOR: lockReq.node_vendor
                        }
                      
                        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                            if (err) {
                                err = new error("500", "Internal Server Error", "Error inserting the Lock ID data for enodeB");
                                logger.debug("Error iinserting the Lock ID data for enodeB: " + err);
                                callback(err);
                            }
                            else {
                                logger.debug("inserting the Lock ID data for enodeB");
                                output['insertLockDataToVP'] = { result, outbinds, rowsAffected };
                                callback();
                            }
                        }, { autoCommit: true, rollbackNeeded: true });
                    } else {
                        callback();
                    }
                }
            ], (err, result) => {
                if (err || createRequestData.isError) {
                    output.errors = resArray;
                    return res.status(500).json(output);
                } else {
                    output.LockRequest = createRequestData;
                    return res.status(200).json(output);
                }
            });
    },
    //API to push lock/unlock status from IOP
    updateStatusofLockReq: function(req, res, next){
        logger.info("##Lock.unlock## - Update status of Lock Request");
        var query = queryFactory.fetchQuery('updateLockReqStatusIOPData');
        var responseArr = new Array();
        let lockReqId = req.params.id || null;
        let lockReqIdStatusData = req.body.statusData || null
        var output = {};
        var params = {};
        let isAuto = lockReqIdStatusData && lockReqIdStatusData.status.toUpperCase() == 'AUTO' ? 'Y' : 'N';
        let self = this;

        if (_.isEmpty(lockReqId) || lockReqId == 'undefined' || lockReqId == 'null') {
            var err = new error("400", "Bad Request", "Required param lockReqId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        if (_.isEmpty(lockReqIdStatusData) || lockReqIdStatusData == 'undefined' || lockReqIdStatusData == 'null') {
            var err = new error("400", "Bad Request", "Required body lockReqIdStatusData cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        params= {
            req_id:lockReqId,site_unid: lockReqIdStatusData.site_unid, status:lockReqIdStatusData.status,
            comments:lockReqIdStatusData.comment, source:lockReqIdStatusData.source, nsa:lockReqIdStatusData.non_service_impacting || null, isAuto
        }
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error updating LockReq Id data");
                logger.debug("Error in updating LockReq Id data: " + err);
                responseArr.push(err);
                output.errors = responseArr;
                res.status(500).json(output);
            }
            else {
                logger.info("Updated LockReq Id data:" + lockReqId);
                if(isAuto == 'Y'){
                    self.insertLocksFromIop(lockReqIdStatusData.site_unid,lockReqId,(data,err) =>{
                        if(err){logger.info("Some error occured while inserting new locks from iop for osw request id" + lockReqId)}
                        else{logger.info("Succesfully synced new locks from iop for osw request id: " + lockReqId)}
                    })
                }
                res.status(200).json({ status:'success',rowsAffected });
            }
        }, { autoCommit: true, rollbackNeeded: true });

    },
    updateIsActive: function(lockReqId, cb) {
        const query = queryFactory.fetchQuery('updateActiveFlag');
        let params = {id : lockReqId}
        oraUtil.execute(query, params, (err, result, outBinds, rowsAffected) => {
            if (err) {
                logger.info("Error while updating isActive" + err);
                err = new error("500", "Internal Server Error", "Error while updating isActive");
                cb(err, null);
            }
            else {
                logger.info('Succesfully updated isActive for request id: ' + lockReqId)
                cb(null, {message: 'Succesfully updated isActive for request id'});
            }
        }, { autoCommit: true, rollbackNeeded: true }); 
    },

    insertLocksFromIop:function(siteUnid, lockReqId, callback){        
        logger.info("## OSW ## - API to insert locks from IOP for: " + siteUnid + ':' + lockReqId);
    
        if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == 'null') {
            logger.info("Site Unid is required")
            callback(null,{message : 'Site Unid is required'})
        }
        if (_.isEmpty(lockReqId) || lockReqId == 'undefined' || lockReqId == 'null') {
            logger.info("Lock request id is required")
            callback(null,{message : 'Lock request id is required'})
        }
        let self = this;

        //Lock history api from iop
        let getLocks =
         new Promise((resolve, reject) => {
            let date = new Date();
            let currentDate = date.getFullYear() + '-' + `${date.getMonth() + 1}` + '-' + `${date.getDate()}`;
            url = config.iopServiceUrl + `/site/${siteUnid}/enodeb/radiolock/?start_date=${currentDate}&end_date=${currentDate}`
            let args = {
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                }
            }
            logger.info("## OSW ## Sector history url: " + url)
            restClient.get(url, args, function (data, response) {
                logger.info("## OSW ##-Successfully got details for site: " + siteUnid);
                if (data && data.errors) {
                    logger.info("## OSW ## => Error while getting lock history" + data.errors[0].detail);
                    reject(data.errors);
                }
                else {
                    logger.info("Successfully fetched locks from iop")
                    resolve(data);
                }
            });
           });
        let query = queryFactory.fetchQuery('lockReqIds');
        let params = { oswRequestId : lockReqId };
        
    new Promise((resolve, reject) => {
        //get lock request id's from sector_lock_action table
        oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
               if (err) {
                   logger.info("Error while Retrieving Lock request ids from action table: " + err);
                   reject(new error(err));
               }
               else {
                   logger.info("Sucessfully retrieved Lock request ids from action table");
                   resolve(result) ;
               }
        });
    }).then(async result =>{
        let {radio_locks} = await getLocks;
        //filter locks/unlocks belonging to osw req id and doesn't exist in action table
        let newLocks = radio_locks ? radio_locks.filter(i =>{
            return i.osw_request_id && i.osw_request_id.LOCK_UNLOCK_REQ_ID && i.osw_request_id.LOCK_UNLOCK_REQ_ID === lockReqId 
            && (!result.map(j => j.LOCK_UNLOCK_ACTION_REQ_ID).includes(i.request_id)
            || (result.filter(j => j.LOCK_UNLOCK_ACTION_REQ_ID === i.request_id && j.ACTION === 'UN LOCK').length === 0 && i.lock_type === 'Un Lock'))
        }) : []
               
        let length = 0;
        if(newLocks.length > 0){
            //reset active locks if there are any new locks from iop
            self.updateIsActive(lockReqId,(err,data)=>{
            if(err){
                logger.info('Error in Updating is Active when moved to auto for request id: ' + lockReqId)
            }
            else{
            logger.info('Succesfully updated isActive for request id: '+ lockReqId);                
            logger.info("## Lock ## - Inserting lock data in Action table");
            newLocks.forEach(lock =>{
            let sectors = lock.radio_unit.split(',');
            let enodes = lock.enodeb_id.split(',')

            for(var j=0; j < sectors.length; j++){
            var query = queryFactory.fetchQuery('saveLockUnlock');
            let params = {
                SECTOR_LOCK_UNLOCK_REQ_ID : lockReqId, LOCK_UNLOCK_ACTION_REQ_ID : lock.request_id, ISACTIVE : "1", ENODEB_ID : enodes[j],
                 RADIO_UNIT : '', LINKED_VENDOR_ID: '', EMAIL_ADDRESS : '', VENDOR: lock.vendor, SECTOR : sectors[j], ACTION: lock.lock_type.toUpperCase(),
                 ACTION_STATUS : lock.status, TIMEZONE : '', REASON : '', SOURCE : 'IOP', CELL_LIST : '', RADIO_UNIT_LOCK_STATUS : '',
                CREATED_BY: lock.created_by, LAST_UPDATED_BY : lock.created_by, ACTION_OPTIONS: ''
            }
            logger.info("## IOP Lock ## - Inserting lock data for lock request id: "+ params.LOCK_UNLOCK_ACTION_REQ_ID + ', sector: '+ sectors[j]);

            oraUtil.execute(query, params, function (err, result2, outBinds, rowsAffected) {
            if (err) {
                length += 1;
                logger.info("## IOP Lock ##  => Error inserting lock details in VP DB: " + err);               
                if(length == sectors.length){ 
                    callback(null, { message:'Error in inserting' })
                }
            }
            else {
                length += 1;
                logger.info("## Lock ##  =>Successfully saved the lock unlock info in VP DB : " + params.LOCK_UNLOCK_ACTION_REQ_ID);          
               if(length == sectors.length){     
                callback({ message:'SUCCESS' },null)
            } 
            }
            }, { autoCommit: true, rollbackNeeded: true });
            }
            })}
        })
        }
        else{
            logger.info("No new locks from iop")
            callback({message : 'No new locks from iop'},null)
        }
    }).catch((err) => {
        logger.info("Error while Retrieving Lock request ids from action table: " + err);        
        callback(null,{message:'Error while Retrieving Lock request ids from action table'})
      });
    },
    getFastHistory:function(req,res,next){
        logger.info("## Lock/Unlock ## =>getting data for the request of past 30 days");
        let output={}
        let resArray=new Array();
        let site_unid=req.params.site_unid;
        let slrhistory=[]
        let date=new Date();
        let fromdate=date-(1000*60*60*24*90);
        fromdate=new Date(fromdate)
        
        if (_.isEmpty(site_unid) || site_unid == 'undefined' || site_unid == 'null') {
            logger.debug("## IOP ## => Required site unid id cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required site unid id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        
        let query=queryFactory.fetchQuery('getSiteDatainVPDB');
        query=query+` and created_date>=:fromdate`
        params={
            unid:site_unid,
           fromdate:fromdate
        }
        oraUtil.execute(query,params,function (err, result, outBinds, rowsAffected) {
            if (err) {
                err = new error("500", "Internal Server Error", "Error getting the sitedata data from VP_DB ");
                logger.error("Error getting the sitedata data from VP_DB: " + err);
                resArray.push(err);
                output.errors=resArray;
                res.status(500).json(output)
            }
            else {
                logger.info("getting the health check request start data");
                if(result.length>0){
                    result.forEach(item=>slrhistory.push(item));
                    output['slrhistory']=slrhistory
                    res.status(200).json(output)
                }
                else{
                err = new error("500", "Internal Server Error", "No sector lock request for the past 90 days ");
                logger.error("No sector lock request for the past 90 days:" + err);
                resArray.push(err);
                output.errors=resArray;
                res.status(500).json(output) 
                }   
                }    
        });



    },
    getLockData: function(req, res, next) {
        logger.debug("## Lock/Unlock ## => getting Lock Data for a request :");
        let output = {};
        let resArray = new Array();
        let lockReqId = req.query.id || null;

        let requestData, notesData, attachmentsData, existingIdData = [null, null, null, null];
        let nsa = '';
        let isWorkComplete = 'N'
        let postCheckCount = '0';
        let getLockUnlockData = [];
        let replace_antenna_work = '';
        let isReminderAcknowledged = '';
        if (_.isEmpty(lockReqId) || lockReqId == 'undefined' || lockReqId == 'null') {
            logger.debug("## IOP ## => Required field id cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
      



        async.series([
            (callback) => {
                let url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.getLockReqDetails.replace(':lock_unlock_request_id',lockReqId);
                let args = {
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## Lock/Unlock ## => URL :", url);

                restClient.get(url, args, function (data, response) {
                    logger.info("## Lock/Unlock ## => Data Retrived :");
                    logger.debug(`## Lock/Unlock ## => getting lock requested data for requestId : ${lockReqId}`);
                    if (data.errors || response.statusCode !==200) {
                        logger.debug("## Lock/Unlock ## => Something went wrong while getting data for the lockReq ");
                        let err1 = new error("500", "Internal server error", "Internal server error occured while getting data for the lockRequest");
                        resArray.push(err1);
                        output.errors = resArray;
                        callback(err1)
                    } else {
                    requestData = data;
                    callback()
                    }
                }, function (err) {
                    logger.debug("## Lock/Unlock ## => Something went wrong while getting data for the lockReq ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while getting data for the lockRequest");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1)
                });
            },
            (callback) => {
                let url = queryFactory.fetchQuery('getReqIdDatafromVP')
                let params = {id: requestData.request_detail.lock_unlock_request_id}

                oraUtil.execute(url, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("400", "Not Found", "Error getting lock/unlock id data ");
                        logger.debug("Error getting lock/unlock id data : " + err);
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err)
                    }
                    else {
                        existingIdData = [];
                        if(result.length > 0) {
                            existingIdData = result;
                            nsa = result[0].NON_SERVICE_IMPACTING || ''
                            isWorkComplete = result[0].IS_WORK_COMPLETE || 'N'
                            isReminderAcknowledged = result[0].IS_REMINDER_ACKNOWLEDGED
                            replace_antenna_work = result[0].REPLACE_ANTENNA_WORK || ''
                        }
                        callback()
                    }
                });
            },
            (callback) => {
                if(existingIdData.length == 0 || requestData.request_detail.status == existingIdData.REQUEST_STATUS) {
                    callback();
                } else {
                    let url = queryFactory.fetchQuery('updateReqIdDatainVP')
                    let params = {
                        unq_id: existingIdData[0].SECTOR_REQ_UNQ_ID,
                        status: requestData.request_detail.status,
                        source: requestData.request_detail.source
                    }

                    oraUtil.execute(url, params, function (err, result, outbinds, rowsAffected) {
                        if (err) {
                            err = new error("400", "Not Found", "Error updating lock/unlock id data ");
                            logger.debug("Error updating lock/unlock id data : " + err);
                            resArray.push(err);
                            output.errors = resArray;
                            callback(err)
                        }
                        else {
                            callback();
                        }
                    }, { autoCommit: true, rollbackNeeded: true });
                }
            },
            (callback) => {
                let url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.getLockReqNotes.replace(':lock_unlock_request_id',lockReqId);
                let args = {
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## Lock/Unlock ## => URL :", url);

                restClient.get(url, args, function (data, response) {
                    logger.info("## Lock/Unlock ## => Data Retrived :");
                    logger.debug(`## Lock/Unlock ## => getting lock notes data for requestId : ${lockReqId}`);
                    notesData = data;
                    callback()
                }, function (err) {
                    logger.debug("## Lock/Unlock ## => Something went wrong while getting notes data for the lockReq ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while getting notes data for the lockRequest");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1)
                });
            },
            (callback) => {
                let url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.getAttachments.replace(':lock_unlock_request_id',lockReqId);
                let args = {
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## Lock/Unlock ## => URL :", url);

                restClient.get(url, args, function (data, response) {
                    logger.info("## Lock/Unlock ## => Data Retrived :");
                    logger.debug(`## Lock/Unlock ## => getting lock attachments data for requestId : ${lockReqId}`);
                    attachmentsData = data;
                    callback()
                }, function (err) {
                    logger.debug("## Lock/Unlock ## => Something went wrong while getting data for the lockReq ");
                    let err1 = new error("500", "Internal server error", "Internal server error occured while getting attachments data for the lockRequest");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback(err1)
                });
            },
            (callback) => {
                let query = queryFactory.fetchQuery('getPostCheckCount')
                let params = {id: requestData.request_detail.lock_unlock_request_id}
                logger.info("## Lock/Unlock ## => Get post check count for lock request id : "+ params.id);

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("400", "Not Found", "Error getting Post check count ");
                        logger.info("Error getting Post check count : " + err);
                        resArray.push(err);
                        output.errors = resArray;
                        // callback(err);
                    }
                    else {
                        logger.info("## Lock/Unlock ## => Data Retrived :");
                        if(result.length > 0) {
                            logger.info("## Lock/Unlock ## => Data Retrived postCheckCount : " + result[0].COUNT );
                            postCheckCount = result[0].COUNT || '0'
                        }
                        callback();
                    }
                });
            },
            (callback) => {
                let query = queryFactory.fetchQuery('getLockUnlockData')
                let params = {id: requestData.request_detail.lock_unlock_request_id}
                logger.info("## Lock/Unlock ## => Get Lock/Unlock data from VP db for lock request id : "+ params.id);

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("400", "Not Found", "Error getting lock/unlock  data ");
                        logger.info("Error getting lock/unlock data : " + err);
                        resArray.push(err);
                        output.errors = resArray;
                        callback(err)
                    }
                    else {
                        logger.info("## Lock/Unlock ## => Data Retrived :");
                        if(result.length > 0) {
                            logger.info("## Lock/Unlock ## => Lock/Unlock data from VP db Retrived");
                            getLockUnlockData = result;
                        }
                        callback();
                    }
                });
            }
        ], (err, result) => {
            if (err) {
                output.errors = resArray;
                return res.status(err.status).json(output);
            } else {
                output.lockRequest = { ...requestData, ...notesData, ...attachmentsData, nsa, postCheckCount, isWorkComplete, isReminderAcknowledged, sectorlockdata : getLockUnlockData, replace_antenna_work: replace_antenna_work};
                return res.status(200).json(output);
            }
        });
    },
    getLockRefData: function(req, res, next) {
        logger.debug("## Lock/Unlock ## => getting Lock Ref Data for a siteUnid :");
        let output = {};
        let resArray = new Array();
        let unid = req.query.unid || null;

        let [siteData, refData] = [null, null];

        if (_.isEmpty(unid) || unid == 'undefined' || unid == 'null') {
            logger.debug("## IOP ## => Required field unid cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field unid cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }


        async.parallel([
            (callback) => {
                let query = queryFactory.fetchQuery('getLockRefData');
                let params = {};

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting LockRef data");
                        logger.debug("Error in getting LockRef data: " + err);
                        resArray.push(err);
                        output.Error = resArray;
                        callback(err);
                    }
                    else {
                        logger.info("Retrieved LockRef data:" + result.length);
                        refData = result;
                       callback()
                    }
                });
            },
            (callback) => {
                let query = queryFactory.fetchQuery('getSiteDatainVPDB');
                let params = {unid};

                oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                    if (err) {
                        err = new error("500", "Internal Server Error", "Error getting site data");
                        logger.debug("Error in getting site data: " + err);
                        resArray.push(err);
                        output.Error = resArray;
                        callback(err);
                    }
                    else {
                        logger.info("Retrieved site data:" + result.length);
                        siteData = result;
                       callback()
                    }
                });
            }
        ], (err, result) => {
            if (err) {
                output.errors = resArray;
                return res.status(err.status).json(output);
            } else {
                output = {siteData, refData};
                return res.status(200).json(output);
            }
        });
    },
    getSiteEnodeBData: function(req, res, next){
        logger.info("##Lock.unlock## - Getting EnodeB data from Fast");
        var query = queryFactory.fetchQuery('updateLockReqStatusData');
        var responseArr = new Array();
        let site_unid = req.query.site_unid || null;
        var output = {};
        var params = {};

        if (_.isEmpty(site_unid) || site_unid == 'undefined' || site_unid == 'null') {
            var err = new error("400", "Bad Request", "Required param lockReqId cannot be null/undefined");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        let url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.getEnodeBDetails.replace(':site_unid', site_unid);
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info("## Lock/Unlock ## => URL :", url);

        restClient.get(url, args, function (data, response) {
            logger.info("## Lock/Unlock MOM-API## => Data Retrived :");
            logger.debug(`## Lock/Unlock MOM API## => getting enodeB data for site unid : ${site_unid}`);
            res.status(200).json({enodeBData: data})
        }, function (error) {
            logger.debug("## Lock/Unlock MOM API## => Something went wrong while getting enodeb data for the unid ");
            let err = new error("500", "Internal server error", "Internal server error occured while getting enodeb data for the unid from FAST");
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        });
    },
    
    getHolidayEvents: function (req, res, next) {
        logger.info("## Lock/Unlock ## => API to Retrieve holiday events");
        let output = {};
        let resArray = new Array();

        var url = `${config.iopServiceUrl}/opscalendar/Holiday/getHolidayEvents`;
        var args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info(`## Lock/Unlock ## => URL : ${url}`);
        restClient.get(url, args, function (data, response) {
            if (data && data.length>0) {
                logger.info(`## Lock/Unlock ## => Retrieved Holiday events from IOP`);
                return res.status(200).json({"holidayEvents" : data});
            } else {
                logger.info("## Lock/Unlock ## => No data found ");
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                resArray.push(err);
                output.errors = resArray;
                res.status(404).json(output);
            }
        }, function (err) {
            logger.info("## Lock/Unlock ## => Something went wrong while fetching Holiday events from IOP" + err);
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching Holiday events from IOP");
            resArray.push(err1);
            output.errors = resArray;
            res.status(500).json(output);
        });
    },


    getOffHours: function (req, res, next) {
        const OFF_HOUR_URLS = {
            'switchId': '/fastdashboard/switch/:switch_unid/getWorkHours',
            'submarketName': '/fastdashboard/switch/getWorkHours?submarket=:submarket',
            'submarketAll': '/fastdashboard/switch/getWorkHours?market=:market',
        }

        logger.info("## Lock/Unlock ## => API to Retrieve Off Hours based on the submarket/switch");
        let output = {};
        let resArray = new Array();

        var args = {
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };

       

            var url;
            if (req.query.submarket) {
                let submarketName = req.query.submarket;
                //config.iopServiceUrl
                //'http://txsliopda8v.nss.vzwnet.com:8025'
                url = config.iopServiceUrl + OFF_HOUR_URLS.submarketName.replace(':submarket', submarketName);
            } else {
                let switchid = req.query.id;
                url = config.iopServiceUrl + OFF_HOUR_URLS.switchId.replace(':switch_unid', switchid);
            }

            logger.info(`## off hours Url## => URL : ${url}`);

            restClient.get(url, args, function (data, response) {
                //   console.log('response get', response)
                if (data && data.work_hour_details && data.work_hour_details.length > 0) {
                    logger.info(`## Lock/Unlock ## => Retrieved Offhours from IOP`);
                    res.status(200).json({ "offhours": data.work_hour_details });
                } else {
                    logger.info("## Lock/Unlock ## => No data found ");
                    let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                    resArray.push(err);
                    output.errors = resArray;
                    res.status(404).json(output);

                    // logger.info(`## Lock/Unlock ## => Error while retreiving`);
                    // reject(res.status(400).json({"message" : 'Bad Request, Please provide valid params' }));
                }
            
            
        
		}, function (err) {
            logger.info("## Lock/Unlock ## => Something went wrong while fetching off-hours from IOP" + err);
            let err1 = new error("500", "Internal server error", "Internal server error occured while fetching off-hours from IOP");
            resArray.push(err1);
            output.errors = resArray;
            return res.status(500).json(output);

		});
       

    },
    // API to create lock of a sector for a site, do not call in staging
    createLock: function (req, res, next) {
            logger.info("## Lock ##  => Create lock request:");
            let output = {};
            let resArray = new Array();
            let result=[]
            let errors=[]
            let { siteUnid } = req.query;
    
            if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == null) {
                logger.info("## Lock ##  => siteUnid cannot be null/undefined/empty");
                var err = new error("400", "Bad Request", "siteUnid cannot be null/undefined/empty");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            
            let {
                SECTOR_LOCK_UNLOCK_REQ_ID,
                ENODEB_ID,
                RADIO_UNIT,
                LINKED_VENDOR_ID,
                EMAIL_ADDRESS,
                VENDOR,
                SECTOR,
                ACTION,
                ACTION_STATUS,
                TIMEZONE,
                REASON,
                SOURCE,
                CELL_LIST,
                RADIO_UNIT_LOCK_STATUS,
                CREATED_BY,
                LAST_UPDATED_BY
            } = req.body || {};

            let createPayload = {};

            if (_.isEmpty(SECTOR_LOCK_UNLOCK_REQ_ID) || SECTOR_LOCK_UNLOCK_REQ_ID == 'undefined' || SECTOR_LOCK_UNLOCK_REQ_ID == null) {
                logger.info("## Lock ##  => SECTOR_LOCK_UNLOCK_REQ_ID cannot be null/undefined/empty");
                var err = new error("400", "Bad Request", "SECTOR_LOCK_UNLOCK_REQ_ID cannot be null/undefined/empty");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            if (_.isEmpty(VENDOR) || VENDOR == 'undefined' || VENDOR == null) {
                logger.info("## Lock ##  => VENDOR cannot be null/undefined/empty");
                var err = new error("400", "Bad Request", "VENDOR cannot be null/undefined/empty");
                resArray.push(err);
                output.errors = resArray;
                return res.status(400).json(output);
            }
            console.log("enableLockUnlock---------",config.enableLockUnlock)

            async.series([
               (callback) => {
                if(config.enableLockUnlock == 'Y'){
                var url = config.iopServiceUrl + `/site/${siteUnid}/enodeb/radiolock?osw_id=${SECTOR_LOCK_UNLOCK_REQ_ID}`;
                createPayload = {
                    "enodeb_radio_lock": {
                        "created_by": CREATED_BY,
                        "enodeb_id": ENODEB_ID,
                        "radio_unit": RADIO_UNIT,
                        "email_list": EMAIL_ADDRESS,
                        "timezone": TIMEZONE,
                        "reason": "",
                        "source": "VP",
                        "vendor": VENDOR?.toLowerCase(),
                        "sector_list": SECTOR 
                    }
                }
                var args = {
                    data: createPayload,
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json",
                    }
                };
                
                logger.info("## Lock ##  => Create Lock api iop url: " + JSON.stringify(url));
                
                console.log("--------------create lock payload-------------",createPayload)
                restClient.post(url, args, function (data, response) {
                    logger.info("## Lock ## => Creating lock for site:" + siteUnid + " and enodeb id: "+  ENODEB_ID.toString());
                    console.log("create lock resp from iop----------",data)
                    if (data && data.message && data.lock_request_id) {
                        logger.info(`## Lock ##  =>Successfully created lock for site, request id is: ${data.lock_request_id}`);
                        result=[data];
                        output.iopResponse = result;
                        callback()

                    }
                    else if(data && data.errors && data.errors.length > 0) {
                        logger.info("## Lock ## => Error creating lock for site id : " + data.errors[0].detail);
                        let err = new error(data.errors[0].status, data.errors[0].title, data.errors[0].detail);
                        resArray.push(err);
                        output.errors = resArray;
                        callback()

                    } else {
                        logger.info("## Lock ## => Error creating lock for site id: " + siteUnid);
                        let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                        resArray.push(err);
                        output.errors = resArray;
                       callback()

                    }
                }, function (err) {
                    logger.info("## Lock/Unlock ## => Something went wrong while creating lock for site id in iop: " + err);
                    let err1 = new error("500", "Internal server error", "Internal server error occured while creating lock for site id");
                    resArray.push(err1);
                    output.errors = resArray;
                    callback();

                });
                
                }
                else{
                    console.log("in else---------------")
                    let data = {
                        "message": `Successfully created radio lock request`,
                        "lock_request_id": Math.floor(Math.random()*90000) + 10000,
                        "enodeb_radio_lock": {
                            "created_by": CREATED_BY,
                            "enodeb_id": ENODEB_ID,
                            "radio_unit": RADIO_UNIT,
                            "email_list": EMAIL_ADDRESS,
                            "timezone": TIMEZONE,
                            "reason": "",
                            "source": "VP",
                            "vendor": VENDOR,
                            "sector_list": SECTOR,
                            "slrId": SECTOR_LOCK_UNLOCK_REQ_ID
                        }
                    }
                    logger.info(`## Lock ##  =>Successfully created lock for site: ${siteUnid}`);
                        result=[data];
                        output.iopResponse = result;
                        callback();
                    
                }
                // if(i == ENODEB_ID.length && output.iopResponse){ callback();}
                // else if(i == ENODEB_ID.length && output.errors){callback(resArray[0]);}
                },
                (callback) => {
                    logger.info("## Lock ##  => Update ISACTIVE TO 0 in VP DB sector_lock_action table for lock_unlock_request_id: " + SECTOR_LOCK_UNLOCK_REQ_ID)
                    query = queryFactory.fetchQuery('updateLockActive');
                    
                    params = { SECTOR_LOCK_UNLOCK_REQ_ID }
                   
                    oraUtil.execute(query, params, function (err, insertResult, outbinds, rowsAffected) {
                        if (err) {
                            logger.info("## Lock ##  => Error in updating ISACTIVE in VP DB " + err);
                            err = new error("500", "Internal Server Error", "Error updating ISACTIVE in VP DB");
                            resArray.push(err);
                            output.errors = resArray;
                            callback(err);
                        } else {
                            logger.info("## Lock ##  =>ISACTIVE Update success in VP DB : " + SECTOR_LOCK_UNLOCK_REQ_ID)
                            logger.info(outbinds, rowsAffected, insertResult);
                            output.vpActiveUpdate = {rowsAffected : rowsAffected };
                            callback(); 
                        }
                    }, { autoCommit: true, rollbackNeeded: true });
                },
                (callback) => {
                    logger.info("## Lock ## - Inserting lock data in Action table");
                    let length = 0;
                  for(var j=0; j < ENODEB_ID.length; j++){
                    var query = queryFactory.fetchQuery('saveLockUnlock');
                    let reqId = result.length > 0 ? result[0].lock_request_id : null
                    let params = {
                        SECTOR_LOCK_UNLOCK_REQ_ID, LOCK_UNLOCK_ACTION_REQ_ID : reqId, ISACTIVE : "1", ENODEB_ID : ENODEB_ID[j], RADIO_UNIT, LINKED_VENDOR_ID, EMAIL_ADDRESS : EMAIL_ADDRESS.toString(),
                        VENDOR, SECTOR : SECTOR[j], ACTION: ACTION.toUpperCase(), ACTION_STATUS : reqId ? "NEW" : "FAILED", TIMEZONE, REASON, SOURCE, CELL_LIST, RADIO_UNIT_LOCK_STATUS,
                        CREATED_BY, LAST_UPDATED_BY, ACTION_OPTIONS: ''
                    }
                    console.log("request id----------",params.LOCK_UNLOCK_ACTION_REQ_ID);
                    logger.info("##Lock ## - Inserting lock data for lock request id: "+ params.LOCK_UNLOCK_ACTION_REQ_ID);
                   
                    oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                        if (err) {
                            length += 1;
                            logger.info("## Lock ##  => Error inserting lock details in VP DB: " + err);
                            err = new error("500", "Internal Server Error", "Error inserting lock details in VP DB");
                            resArray.push(err);
                            output.errors = resArray;
                            if(length == ENODEB_ID.length){callback(err);}
                        }
                        else {
                            length += 1;
                            output.vpInsert = { message : "SUCCESS" };
                            logger.info("## Lock ##  =>Successfully saved the lock unlock info in VP DB : " + params.LOCK_UNLOCK_ACTION_REQ_ID);          
                           if(length == ENODEB_ID.length){ callback(); } 
                        }
                    }, { autoCommit: true, rollbackNeeded: true });
                }
                },
            ], (err, result) => {
            if (err) {
                output.errors = resArray;
                return res.status(err.status).json(output);
            } else {
                return res.status(200).json(output);
            }
            })
    },

    //API to unlock sector for given lock request id
    sectorUnlock: function (req, res, next) {
        logger.info("## Unlock ##  => Create Unlock request:");
        let output = {};
        let resArray = new Array();
        let result=[]
        let { siteUnid } = req.query;

        if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == null) {
            logger.info("## Unlock ##  => siteUnid cannot be null/undefined/empty");
            var err = new error("400", "Bad Request", "siteUnid cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        
        let { request_id, enodeb_id, created_by, radio_unit, sector, reason, linked_vendor_id, email_ids, timezone, lock_type, status, vendor, 
        osw_request_id, optionValues }= req.body || {};
    
        let unlockPayload = {};
        let lockUnlockIds = {};

        if (request_id.length == 0) {
            logger.info("## Unlock ##  => request_id cannot be null/undefined/empty");
            var err = new error("400", "Bad Request", "request_id cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        console.log("enableLockUnlock---------",config.enableLockUnlock)

        async.series([
           (callback) => {
            if(config.enableLockUnlock == 'Y'){
            var url = config.iopServiceUrl + `/site/enodeb/radiolock/execute?site_unid=${siteUnid}&osw_request_id=${osw_request_id}`;
            
             unlockPayload = { 
                request_id : request_id[0],
                requestedBy : created_by, 
                source : "VP"
                }
            
            var args = {
                data: unlockPayload,
                parameters: {},
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json",
                }
            };
            
            logger.info("## Unlock ##  => Sector Unlock api iop url: " + JSON.stringify(url));
            
            console.log("--------------create unlock payload-------------",unlockPayload)

            restClient.post(url, args, function (data, response) {
                logger.info("## Unlock ## => Creating unlock for lock request id:" + request_id[0] + " and sector: "+ sector.toString());
                console.log("create unlock resp from iop----------",data)
                if (data && data.message) {
                    logger.info("# Unlock ## =>Successfully created unlock for lock request id:" + request_id[0]);
                    result=[data];
                    output.iopResponse = result;
                    callback()

                }
                else if(data && data.errors && data.errors.length > 0) {
                    logger.info("## Unlock ## => Error creating unlock for site id, error : " + data.errors[0].detail);
                    let err = new error(data.errors[0].status, data.errors[0].title, data.errors[0].detail);
                    resArray.push(err);
                    output.errors = resArray;
                   callback(err)

                } else {
                    logger.info("## Unlock ## => Error creating unlock for site id" + siteUnid);
                    let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                    resArray.push(err);
                    output.errors = resArray;
                    callback(err)
                }
            }, function (err) {
                logger.info("## Lock/Unlock ## => Something went wrong while creating unlock for site in iop",err);
                let err1 = new error("500", "Internal server error", "Internal server error occured while creating unlock for site");
                resArray.push(err1);
                output.errors = resArray;
                callback(err)
            });
            
            }
            else{
                console.log("in else---------------")                
                let data = {
                    "message": "Radio Unlock request submitted",
                }
                logger.info("# Unlock ## =>Successfully created unlock for lock request id:" + request_id[0]);
                result=[data];
                output.iopResponse = result;
                callback();            
            }
            // if(i == enodeb_id.length && output.iopResponse){ callback();}
            // else if(output.errors){callback(resArray[0]);}
            },
            (callback) => {
                logger.info("## Unlock ##  => Update ISACTIVE TO 0 in VP DB sector_lock_action table for lock_unlock_request_id: " + osw_request_id)
                let length = 0;
                for(var k=0; k < sector.length; k++){
                query = queryFactory.fetchQuery('updateLockActive');
                query+=' and (SECTOR in (:SECTOR) and upper(ACTION)=upper(:ACTION)) or LOCK_UNLOCK_ACTION_REQ_ID in (:requestId)'
                
                params = { SECTOR_LOCK_UNLOCK_REQ_ID : osw_request_id, ACTION : "UN LOCK", SECTOR : sector[k], requestId : request_id[k]}
               
                oraUtil.execute(query, params, function (err, insertResult, outbinds, rowsAffected) {
                    if (err) {
                        length += 1;
                        logger.info("## Unlock ##  => Error in updating ISACTIVE in VP DB " + err);
                        err = new error("500", "Internal Server Error", "Error updating ISACTIVE in VP DB");
                        resArray.push(err);
                        output.errors = resArray;
                        if(length == sector.length){ callback(err); }
                    } else {
                        length += 1;
                        logger.info("## Unlock ##  =>ISACTIVE Update success in VP DB for osw_request_id: " + osw_request_id)
                        logger.info(outbinds, rowsAffected, insertResult);
                        output.vpActiveUpdate = {rowsAffected : rowsAffected * sector.length};
                        if(length == sector.length){ callback(); } 
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            }
            },
            (callback) => {
                logger.info("## Unlock ## - Inserting lock data in Action table");
                let length = 0;
              for(var j=0; j < sector.length; j++){
                var query = queryFactory.fetchQuery('saveLockUnlock');
                let params = {
                    SECTOR_LOCK_UNLOCK_REQ_ID : osw_request_id,
                    LOCK_UNLOCK_ACTION_REQ_ID : request_id[0], ISACTIVE : "1", ENODEB_ID : enodeb_id[j],
                    RADIO_UNIT : null, LINKED_VENDOR_ID : linked_vendor_id, EMAIL_ADDRESS : email_ids.toString(),
                    VENDOR : vendor, SECTOR : sector[j], ACTION : "UN LOCK", ACTION_STATUS : "NEW", TIMEZONE : timezone, REASON : reason, SOURCE : "VP",
                    CELL_LIST : null, RADIO_UNIT_LOCK_STATUS : null,
                    CREATED_BY : created_by, LAST_UPDATED_BY : created_by, ACTION_OPTIONS: optionValues               }
                console.log("request id----------",params.LOCK_UNLOCK_ACTION_REQ_ID);
                logger.info("## Unlock ## - Inserting unlock data for lock request id: "+ request_id[0]);
               
                oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
                    if (err) {
                        length += 1;
                        logger.info("## Unlock ##  => Error inserting lock details in VP DB: " + err);
                        err = new error("500", "Internal Server Error", "Error inserting lock details in VP DB");
                        resArray.push(err);
                        output.errors = resArray;
                        if(length == sector.length){ callback(err); } 

                    }
                    else {
                        length += 1;
                        output.vpInsert = { message : "SUCCESS" };
                        logger.info("## Unlock ##  =>Successfully saved the lock unlock info in VP DB : " + params.LOCK_UNLOCK_ACTION_REQ_ID);          
                       if(length == sector.length){ callback(); } 
                    }
                }, { autoCommit: true, rollbackNeeded: true });
            }
            }
        ], (err, result) => {
        if (err) {
            output.errors = resArray;
            return res.status(err.status).json(output);
        } else {
            console.log("lockUnlockIds unlock",lockUnlockIds)
            return res.status(200).json(output);
        }
        })
    },
    //API to update SLR status from AUTO to NEW/COMPLETED and work complete in sector_lock_unlock_request and IOP based on lock_unlock_request_id
    updateLockStatus: function (req, res, next) {
        logger.info("## Lock/Unlock ##  => Update Status to NEW/COMPLETED when current status is AUTO.");
        let output = {};
        let resArray = new Array();

        let lockReqId = req.query.lockReqId || null;
        let { status, updated_by, work_task_notes, isReminderAcknowledged } = req.body || {};
        let isReminderAck = isReminderAcknowledged;
        if (_.isEmpty(lockReqId) || lockReqId == 'undefined' || lockReqId == null) {
            logger.info("## Lock/Unlock ##  => lockReqId cannot be null/undefined/empty");
            var err = new error("400", "Bad Request", "lockReqId cannot be null/undefined/empty");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }

        //updating only isreminderacknowledged attribute if user clicked on No
        if (status==null){
            async.series([
                (callback) => {
            logger.info("## Lock/Unlock ##  => Update is_reminder_ack to No in VP DB")
            let query = queryFactory.fetchQuery('updateReminderAck');
            let params = {lockReqId, isReminderAck }
            oraUtil.execute(query, params, function (err, insertResult, outbinds, rowsAffected) {
                if (err) {
                    logger.info("## Lock/Unlock ##  => Error in updating is_reminder_ack in VP DB " + err);
                    err = new error("500", "Internal Server Error", "Error updating is_reminder_ack in VP DB");
                    resArray.push(err);
                    output.errors = resArray;
                    callback(err);
                } else {
                    let data = {
                        "message": "OSW reminder updated successfully",
                        "lock_unlock_request_id": lockReqId
                    }
                    logger.info("## Lock/Unlock ##  => Update success to is_reminder_ack No in VP DB: " + rowsAffected)
                    logger.info(outbinds, rowsAffected, insertResult);
                    output['vpUpdate'] = { rowsAffected };
                    output['iopUpdate'] = data
                    callback();
                }
            }, { autoCommit: true, rollbackNeeded: true });  

            }], (err, result) => {
                if (err) {
                    output.errors = resArray;
                    return res.status(err.status).json(output);
                } else {
                    return res.status(200).json(output);
                }
            })
        }

        //avoid executing the below following snippets if user sent the status as null and updating only isreminderacknowledged attribute
        if(status==null){return}

        let isWorkComplete = status == 'COMPLETED' ? 'Y' : 'N';
        let isAuto = status == 'NEW' ? "N" : "Y";
        let workCompleteNotes = isWorkComplete == 'Y' && work_task_notes && work_task_notes.length > 0 ? work_task_notes[0] : null;
        let issues_worked = isWorkComplete == 'Y' && work_task_notes && work_task_notes.length > 1 ? work_task_notes[1] : null;
        let faultCode = workCompleteNotes ? workCompleteNotes.split('^')[1] ? workCompleteNotes.split('^')[1] : '' : null;
        let resolutionCode = workCompleteNotes ? workCompleteNotes.split('^')[2] ? workCompleteNotes.split('^')[2] : '' : null;
        let workTaskFormatted = workCompleteNotes ? [`Resolution Comment: ${workCompleteNotes.split('^')[0]} ${ faultCode.length > 0 ? ` | Fault Code: ${faultCode} ` : '' }`] : work_task_notes;

       

    async.series([
        (callback) => {
            logger.info("## Lock/Unlock ##  => Update SLR Status to NEW/COMPLETE in VP DB")
            let query = queryFactory.fetchQuery('updateLockStatus');
            let params = { status, workCompleteNotes, isWorkComplete, lastUpdatedBy: updated_by, lockReqId, isAuto, faultCode, resolutionCode, isReminderAck}
            oraUtil.execute(query, params, function (err, insertResult, outbinds, rowsAffected) {
                if (err) {
                    logger.info("## Lock/Unlock ##  => Error in updating SLR status in VP DB " + err);
                    err = new error("500", "Internal Server Error", "Error updating SLR status in VP DB");
                    resArray.push(err);
                    output.errors = resArray;
                    callback(err);
                } else {
                    logger.info("## Lock/Unlock ##  => Update success to NEW/COMPLETE in VP DB: " + rowsAffected)
                    logger.info(outbinds, rowsAffected, insertResult);
                    output['vpUpdate'] = {rowsAffected};
                    callback();
                }
            }, { autoCommit: true, rollbackNeeded: true });
        },
       (callback) => {
        var url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.updateLockStatus.replace(':lock_unlock_request_id',lockReqId);
        var args = {
            data:{ status, updated_by, "work_task_notes": workTaskFormatted, "source":"VP", issues_worked, ticketClosureData:{fault_code:faultCode, resolution:resolutionCode, resolution_desc:workCompleteNotes} },
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json",
            }
        };
        logger.info("## Lock/Unlock ##  => Update Status to NEW/COMPLETE iop url: " + JSON.stringify(url))
        restClient.put(url, args, function (data, response) {
            logger.info("## Lock/Unlock ## => Updating SLR Status in iop:");
            if (data && data.message) {
                logger.info(`## Lock/Unlock ##  => Updated SLR Status for request id : ${lockReqId}`);
                output['iopUpdate'] = data
                callback();
            }
            else if(data && data.errors && data.errors.length > 0) {
                logger.info("## Lock/Unlock ## => Error updating status for the request id in iop: " + lockReqId);
                let err = new error(data.errors[0].status, data.errors[0].title, data.errors[0].detail);
                resArray.push(err);
                output.errors = resArray;
                callback(err);
            } else {
                logger.info("## Lock/Unlock ## => Error updating status for the request id in iop: "+ lockReqId);
                let err = new error('404', 'Internal Server Error', "Server has returned invalid response");
                resArray.push(err);
                output.errors = resArray;
               callback(err);
            }
        }, function (err) {
            logger.info("## Lock/Unlock ## => Something went wrong while updating Lock request status in iop: "+ err);
            let err1 = new error('500', "Internal server error", "Internal server error occured while updating the lock request status in iop");
            resArray.push(err1);
            output.errors = resArray;
            callback(err);
        });
        }            
    ], (err, result) => {
    if (err) {
        output.errors = resArray;
        if(res != null) {
            return res.status(err.status).json(output);
        }
    } else {
        if(res != null) {
            return res.status(200).json(output);
        }
    }
    })
},
    getOpenOswForUser: function (req, res, next) {
        logger.info("## OSW ## - API to retrieve Number of in progress osw for a user");
        var responseArr = new Array();
        var output = {};
        if (_.isEmpty(req.query.user_id) || req.query.user_id == 'undefined' || req.query.user_id == 'null') {
            let err = new error("400", "Bad Request", `Required param user_id cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
        let query = queryFactory.fetchQuery('getOpenOswCount');
        let params = {user_id : req.query.user_id};
        
        new Promise((resolve, reject) => {

            oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
               if (err) {
                   logger.info("Error while Retrieving open OSW count from DB: " + err);
                   err = new error("500", "Internal Server Error", "Error while Retrieving open OSW count");
                   reject(err);
               }
               else {
                   logger.info("Sucessfully retrieved open OSW count for user: "+ req.query.user_id);
                   resolve(result) ;
               }
           });
           })
           .then(result =>{
                logger.info("In Progress OSW count: "+ result)
                res.status(200).json({openOsw : result})
           }).catch((err) => {
                logger.info("Error while Retrieving open OSW count from DB: " + err);
                responseArr.push(err);
                output.errors = responseArr;
                res.status(500).json(output)
          });
    },

    getOswDates: function (req, res, next) {
        logger.info("## OSW ## - API to get osw dates");
        var responseArr = new Array();
        var output = {};
        let query = queryFactory.fetchQuery('getOswDates');
        let work_order_id = req.query.work_order_id;
        let params = {work_order_id};
        
        if (_.isEmpty(work_order_id) || work_order_id == 'undefined' || work_order_id == 'null') {
            let err = new error("400", "Bad Request", `Required param work_order_id cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }

        new Promise((resolve, reject) => {
            oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
               if (err) {
                   logger.info("Error while Retrieving OSW date from DB: " + err);
                   err = new error("500", "Internal Server Error", "Error while Retrieving OSW dates");
                   reject(err);
                }
                else {
                   logger.info("Sucessfully retrieved OSW dates for work_order_id: "+ req.query.work_order_id);
                   resolve(result) ;
                }
            });
        }).then(result =>{
            logger.info("OSW date: "+ result)
            if(result && result.length == 0) {
                res.status(200).json({Osw_Date : []})
            } 
            else {
                let osw_dates = result.map(obj => obj?.OSW_DATE?.toISOString()?.split('T')[0])
                const unique_osw_dates = [...new Set(osw_dates)]
                res.status(200).json({Osw_Date : unique_osw_dates})
            }
        }).catch((err) => {
            logger.info("Error while Retrieving OSW date from DB: " + err);
            responseArr.push(err);
            output.errors = responseArr;
            res.status(500).json(output)
        });
    },
    
    /**
     * API to sync osw status
     * get New, In progress osw req ids from db to update
     * inputs (optional) - status,market,submarket
     * Retrieve details from iop history api to update the status
     */
    syncOswStatus: function (req, res, next) {
        logger.info("## OSW ## - API to sync OSW status from iop");
        var responseArr = new Array();
        var output = {};
        let {market, submarket, status} = req?.query || {}
        
        let query = queryFactory.fetchQuery('oswReqIdsToUpdate');
        let params = {};
        if(status){
            query += `,'${status.toUpperCase()}'`
        }
        query += ')'
        if(market){
            query += ` and lower(market)='${market.toLowerCase()}'`
        }
        if(submarket){
            query += ` and lower(sub_market)='${submarket.toLowerCase()}'`
        }
        new Promise((resolve, reject) => {

            oraUtil.execute(query, {}, function (err, result, outBinds, rowsAffected) {
               if (err) {
                   logger.info("Error while Retrieving open OSW count from DB: " + err);
                   err = new error(500, "Internal Server Error", "Error while Retrieving open OSW count");
                   reject(err);
               }
               if (result && result.length == 0) {
                   logger.info("No lock ids to update: " );
                   err = new error(404, "Not Found", "There are no lock ids to update");
                   reject(err);
               }
               else {
                   logger.info("Sucessfully retrieved lock request ids: "+ result.length);
                   resolve(result.map(r => r.LOCK_UNLOCK_REQUEST_ID));
               }
           });
           })
           .then(async reqIds =>{
                logger.info("OSW count: "+ reqIds.length)
                let total =  reqIds && reqIds.length || 0

                reqIds.forEach(async (id, index) =>{
                let url = config.iopServiceUrl + FAST_LOCKUNLOCK_URLS.getLockReqDetails.replace(':lock_unlock_request_id',id);
                let args = {
                    parameters: {},
                    headers: {
                        "Accept": "application/json",
                        "Authorization": config.app.authHeader,
                        "Content-Type": "application/json"
                    }
                };
                logger.info("## Lock/Unlock ## => URL :" +url);
                await restClient.get(url, args, async function (data, response) {
                    logger.info(`## Lock/Unlock ## => lock request data for requestId : ${id}`);
                    if (data.errors) {
                        logger.info("## Lock/Unlock ## => Something went wrong while getting data for the lockReq "+ id +':'+ JSON.stringify(data.errors));
                        let err1 = new error("500", "Internal server error", data.errors[0].detail);
                        responseArr.push(err1);
                        output.errors = responseArr;
                        if(index == total-1 && res){res.status(500).json(output)}

                    } else if ( response.statusCode !==200) {
                        logger.info("## Lock/Unlock ## => Something went wrong while getting data for the lockReq "+ id +':'+ JSON.stringify(data));
                        let err1 = new error("500", "Internal server error","Something went wrong");
                        responseArr.push(err1);
                        output.errors = responseArr;
                        if(index == total-1 && res){res.status(500).json(output)}

                    } else {
                        query = queryFactory.fetchQuery('syncOswStatus')
                        params = {
                            id,
                            status: data.request_detail.status
                        }
                        await oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
                            if (err) {
                                logger.info("Error in updating Sync status : " + err);
                                err = new error("500", "Internal Server Error", "Error updating Sync status");
                                responseArr.push(err);
                                output.error = responseArr;
                                if(index == total-1 && res){res.status(500).json(output)}
                            } else {
                                logger.info(`${outbinds}, ${rowsAffected}, ${result}`)
                                logger.info("successfully updated Sync status : " + id);
                                if(index == total-1 && res){
                                    res.status(200).json({count : reqIds.length, message : 'SUCCESS'})
                                }}
                        }, { rollbackNeeded: true });
                                          
                    }
                });
                     
            })
           }).catch((err) => {
                logger.info("Error while updated osw status from iop to vp " + err);
                responseArr.push(err);
                output.errors = responseArr;
                if(res) res.status(500).json(output)
          });
    },

    getSpectrumResult: function (req, res, next) {
    logger.info(`## VP ## => Get Spectrum Results`)
    let request_id = req.params.request_id
    let resArray = []
    let output = {}
    if (_.isEmpty(request_id) || request_id == 'undefined' || request_id == 'null') {
        let err = new error("400", "Bad Request", "Required field request_id cannot be null/undefined");
        resArray.push(err);
        output.errors = resArray;
        logger.error(`## VP ## => Error occured in Get Spectrum Results. Error: Required field request_id cannot be null/undefined`)
        return res.status(400).json(output);
    }
   
    let url = `${config.iopServiceUrl}/neops/ercspec/request/${request_id}/view`;

    var args = {
        headers: {
            "Accept": "application/json",
            "Authorization": config.app.authHeader,
            "Content-Type": "application/json",
        }
    }
    new Promise((resolve, reject) => {
        restClient.get(url, args, function (data, response) {
            if (data && data.errors && data.errors.length>0) {

                logger.error(`## VP ## => Error occured in Get Spectrum Results. Error: ${data.errors[0]}`)
                let err = new error(data, "Error occured in Get Spectrum Results");
                resArray.push(err);
                output.errors = data["errors"];
                reject(res.status(data.errors[0].status).json(output));
            }
            else {
                logger.info(`## VP ## => Successfully received data in Get Spectrum Results`)
                resolve(res.status(200).json(data))
            }
        })
        }).catch((err) => {
            logger.error(`## VP ## => Error occured in Get Spectrum Results. Error: ${err}`)
            let errr = new error("500", "Internal server error", "Internal server Error  occured while Getting Spectrum Results");
            resArray.push(errr);
            output.errors = resArray;
        })


    },

    getSiteSectorCarriers: function (req, res, next) {
        logger.info(`## VP ## => Get Site Sector Carriers Results`)
        let siteUnid = req.params.siteUnid
        let resArray = []
        let output = {}
        if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == 'null') {
            let err = new error("400", "Bad Request", "Required field siteUnid cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            logger.error(`## VP ## => Error occured in Get Site Sector Carriers Results. Error: Required field siteUnid cannot be null/undefined`)
            return res.status(400).json(output);
        }
       
        let url = `${config.iopServiceUrl}/neops/prb/site/${siteUnid}/getSiteSectorCarriers`;
    
        var args = {
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
            }
        }
        new Promise((resolve, reject) => {
            restClient.get(url, args, function (data, response) {
                if (data && data.errors && data.errors.length>0) {
    
                    logger.error(`## VP ## => Error occured in Get Site Sector Carriers Results. Error: ${data.errors[0]}`)
                    let err = new error(data, "Error occured in Get Site Sector Carriers Results");
                    resArray.push(err);
                    output.errors = data["errors"];
                    reject(res.status(data.errors[0].status).json(output));
                }
                else {
                    logger.info(`## VP ## => Successfully received data in Get Site Sector Carriers Results`)
                    resolve(res.status(200).json(data))
                }
            })
            }).catch((err) => {
                logger.error(`## VP ## => Error occured in Get Site Sector Carriers Results. Error: ${err}`)
                let errr = new error("500", "Internal server error", "Internal server Error  occured while Getting  Site Sector Carriers Results");
                resArray.push(errr);
                output.errors = resArray;
            })
    
    
    },
    downloadSpectrumResult: function (req, res, next) {
        logger.info(`## VP ## => Get downloadSpectrumResults`)
        let requestId = req.params.requestId
        let resArray = []
        let output = {}
        if (_.isEmpty(requestId) || requestId == 'undefined' || requestId == 'null') {
            let err = new error("400", "Bad Request", "Required field requestId cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            logger.error(`## VP ## => Error occured in Get download Spectrum Results. Error: Required field requestId cannot be null/undefined`)
            return res.status(400).json(output);
        }
       
        let url=`${config.iopServiceUrl}/neops/ercspec/request/${requestId}/download`
    
        var args = {
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
            }
        }
        new Promise((resolve, reject) => {
            restClient.get(url, args, function (data, response) {
                if (data && data.errors && data.errors.length>0) {
    
                    logger.error(`## VP ## => Error occured in Get downloadSpectrumResults. Error: ${data.errors[0]}`)
                    let err = new error(data, "Error occured in Get downloadSpectrumResults");
                    resArray.push(err);
                    output.errors = data["errors"];
                    reject(res.status(data.errors[0].status).json(output));
                }
                else {
                let buff = new Buffer(data);
                let base64data = buff.toString('base64');
                logger.info(`## VP ## => Successfully received data in Get downloadSpectrumResults`)
                return res.status(200).json({ data: base64data });
                }
            })
            }).catch((err) => {
                logger.error(`## VP ## => Error occured in downloadSpectrumResults Results. Error: ${err}`)
                let errr = new error("500", "Internal server error", "Internal server Error  occured while Getting  downloadSpectrum Results");
                resArray.push(errr);
                output.errors = resArray;
            })
    
    
    },

    getSpectrumReportAnalysis: function (req, res, next) {
            logger.info(`## VP ## => Get Spectrum Analysis Report`)
            let siteUnid = req.params.siteUnid;
            let date = new Date();
            let start_date = date.getFullYear() + '-' + `${date.getMonth() + 1}` + '-' + `${date.getDate()-2}`;
            let end_date = date.getFullYear() + '-' + `${date.getMonth() + 1}` + '-' + `${date.getDate()}`;
            let resArray = []
            let output = {}
            if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == 'null') {
                let err = new error("400", "Bad Request", "Required field siteUnid cannot be null/undefined");
                resArray.push(err);
                output.errors = resArray;
                logger.error(`## VP ## => Error occured in Get Spectrum Analysis Report. Error: Required field siteUnid cannot be null/undefined`)
                return res.status(400).json(output);
            }
           
            let url = `${config.iopServiceUrl}/neops/ercspec/site/${siteUnid}/?startDate=${start_date}&endDate=${end_date}`;
        
            var args = {
                headers: {
                    "Accept": "application/json",
                    "Authorization": config.app.authHeader,
                    "Content-Type": "application/json",
                }
            }
            new Promise((resolve, reject) => {
                restClient.get(url, args, function (data, response) {
                    if (data && data.errors) {
        
                        logger.error(`## VP ## => Error occured in Get Spectrum Analysis Report. Error: ${data.errors}`)
                        let err = new error(data, "Error occured in Get Spectrum Analysis Report");
                        resArray.push(err);
                        output.errors = data["errors"];
                        reject(res.json(output));
                    }
                    else {
                        logger.info(`## VP ## => Successfully received data in Get Spectrum Analysis Report`)
                        let updatedData=data?.spectrum_requests?.map(request=>{
                            return {"req_type":"Spectrum Analyzer",...request}
                        }) || []
                        updatedData.sort((a, b) => new Date(b.created_on) - new Date(a.created_on));
                        resolve(res.status(200).json({"spectrum_requests":updatedData}))
                    }
                })
                }).catch((err) => {
                    logger.error(`## VP ## => Error occured in Get Spectrum Analysis Report. Error: ${err}`)
                    let errr = new error("500", "Internal server error", "Internal server Error  occured while Getting  Spectrum Analysis Report");
                    resArray.push(errr);
                    output.errors = resArray;
                })
        
        
    },    
    createSpectrumAnalyser: async (req, res, next) => {

        let output = {}
        if (_.isEmpty(req.body) || req.body == 'undefined' || !req.body.request) {
            var err = new error("400", "Bad Request", "Request body cannot be empty / undefined");
            output.errors = [err];
            logger.error(`Error in Creating spectrum analyser, Error: Request body cannot be empty / undefined `);
            return res.status(400).json(output);
        }
        let url=`${config.iopServiceUrl}/neops/ercspec/create`
        var args = {
            data:req.body,
            headers: {
				'Content-Type': 'application/json',
				"Accept": "application/json",
				"Authorization": config.app.authHeader
			},
        };
        restClient.post(url, args, function (data, response) {
            if (data && data.errors==null && data.result=="Started Spectrum Analysis!") {
                logger.info(`Successfully created spectrum Analyser`);
                return res.status(200).json(data);
            }
            else {
                var err = new error(data.errors)
                output.errors = [err]
                logger.error(`Error while Creating Spectrum Analyser, Error:${data.errors}`);
                return res.json(output)
            }
        })
    },
    
    getOSWAutoReplyMessagesByUnid: function (req, res, next) {
        logger.info(`## VP ## => getOSWAutoReplyMessagesByUnid`)
        let siteUnid = req.params.siteUnid;
        let resArray = []
        let output = {}
        if (_.isEmpty(siteUnid) || siteUnid == 'undefined' || siteUnid == 'null') {
            let err = new error("400", "Bad Request", "Required field siteUnid cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            logger.error(`## VP ## => Error occured in getOSWAutoReplyMessagesByUnid. Error: Required field siteUnid cannot be null/undefined`)
            return res.status(400).json(output);
        }
       
        let url = `${config.iopServiceUrl}/fastdashboard/broadcast/getOSWAutoReplyMessagesByUnid/${siteUnid}`;
    
        let args = {
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
            }
        }
        new Promise((resolve, reject) => {
            restClient.get(url, args, function (data, response) {
                if (data && data.errors) {
                    logger.error(`## VP ## => Error occured in getOSWAutoReplyMessagesByUnid. Error: ${data.errors}`)
                    let err = new error(data, "Error occured in getOSWAutoReplyMessagesByUnid");
                    resArray.push(err);
                    output.errors = data["errors"];
                    reject(res.json(output));
                }
                else {
                    logger.info(`## VP ## => Successfully received data in getOSWAutoReplyMessagesByUnid`)
                    resolve(res.status(200).json(data))
                }
            })
            }).catch((err) => {
                logger.error(`## VP ## => Error occured in getOSWAutoReplyMessagesByUnid. Error: ${err}`)
                let errr = new error("500", "Internal server error", "Internal server Error  occured while Getting  Spectrum Analysis Report");
                resArray.push(errr);
                output.errors = resArray;
                return res.status(500).json(output)
            })
        },
        updateVendorTrained: function (req, res, next) {
            logger.info("##Vendor Portal## - update vendor trained")
            let sqlQuery = queryFactory.fetchQuery('updateVendorTrained');
            let output = {}
            let responseArr = []
            let { opstracker_userid, vendor_trained } = req.body.oswTrainedInput
            if (_.isEmpty(opstracker_userid) || opstracker_userid == 'undefined' || opstracker_userid == 'null') {
                var err = new error("400", "Bad Request", `Required param OPSTRACKER_USERID cannot be null/undefined`);
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(400).json(output)
            }
            let params = { opstracker_userid, vendor_trained };
            oraUtil.execute(sqlQuery, params, function (err, result, outbinds, rowsAffected) {
                if (err) {
                    err = new error("500", "Internal Server Error", "Error updating osw trained");
                    logger.debug("Error in updating osw trained: " + err);
                    responseArr.push(err);
                    output.errors = responseArr;
                    return res.status(500).json(output);
                } else {
                    logger.info("update vendor trained response = ", outbinds, rowsAffected, result)
                    return res.status(200).json({ 'updateVendorTrained': "osw trained successfully" });
                }
            }, { autoCommit: true, rollbackNeeded: true });
        },
    updateLockUnlockStatus: function (req, res, next) {
        logger.info("## OSW ## - Manual update sector_lock_action status from IOP")
        let sqlQuery = queryFactory.fetchQuery('updateLockUnlockStatus');
        let output = {}
        let responseArr = []
        let { request_id, status, action, updated_by } = req.body
        if (_.isEmpty(request_id) || request_id == 'undefined' || request_id == 'null') {
            var err = new error("400", "Bad Request", `Required param request_id cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output)
        }
        if (_.isEmpty(status) || status == 'undefined' || status == 'null') {
            var err = new error("400", "Bad Request", `Required param status cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output)
        }
        let params = { request_id, status, action, updated_by };
        oraUtil.execute(sqlQuery, params, function (err, result, outbinds, rowsAffected) {
            if (err) {
                logger.info("Error in updating lock status: " + err);
                let err = new error("500", "Internal Server Error", "Error updating lock/unlock status");
                responseArr.push(err);
                output.errors = responseArr;
                return res.status(500).json(output);
            } else {
                logger.info("Success update lock/unlock status = " + rowsAffected)
                return res.status(200).json({ 'message': "success" });
            }
        }, { autoCommit: true, rollbackNeeded: true });
    },
    getOSWInfo: function (req, res, next) {
        logger.info("## OSW ## - API to get OSW info");
        let responseArr = new Array();
        let output = {};
        let query = queryFactory.fetchQuery('getOSWInfo');
        let work_order_id = req.query.work_order_id;
        let params = {work_order_id};
        
        if (_.isEmpty(work_order_id) || work_order_id == 'undefined' || work_order_id == 'null') {
            let err = new error("400", "Bad Request", `Required param work_order_id cannot be null/undefined`);
            responseArr.push(err);
            output.errors = responseArr;
            return res.status(400).json(output);
        }
    
        new Promise((resolve, reject) => {
            oraUtil.execute(query, params, function (err, result, outBinds, rowsAffected) {
               if (err) {
                   logger.info("Error while Retrieving OSW info from DB: " + err);
                   err = new error("500", "Internal Server Error", "Error while Retrieving OSW info");
                   reject(err);
                }
                else {
                   logger.info("Successfully retrieved OSW info for work_order_id: "+ req.query.work_order_id);
                   resolve(result);
                }
            });
        }).then(result => {
            logger.info("OSW info retrieved: " + result.length + " records");
            if(result && result.length == 0) {
                res.status(200).json({oswInfo : []})
            }
            else {
                // Group by OSWID
                const oswGroups = {};
                
                // Process each row
                result.forEach(record => {
                    const id = record.OSWID;
                    
                    // If this is the first time we're seeing this OSWID, initialize it
                    if (!oswGroups[id]) {
                        oswGroups[id] = {
                            OSWID: id,
                            createdDate: record.createdDate,
                            lastUpdatedDate: record.lastUpdatedDate,
                            OSWStatus: record.OSWStatus
                        };
                    } else {
                        // If we've seen this OSWID before, update values as needed
                        
                        // Keep the earliest createdDate
                        if (record.createdDate < oswGroups[id].createdDate) {
                            oswGroups[id].createdDate = record.createdDate;
                        }
                        
                        // Keep the latest lastUpdatedDate and its associated status
                        if (record.lastUpdatedDate > oswGroups[id].lastUpdatedDate) {
                            oswGroups[id].lastUpdatedDate = record.lastUpdatedDate;
                            oswGroups[id].OSWStatus = record.OSWStatus;
                        }
                    }
                });
                
                // Convert the grouped object back to an array
                const oswInfo = Object.values(oswGroups).map(obj => {
                    return {
                        "oswId": obj.OSWID,
                        "createdDate": obj.createdDate ? obj.createdDate.toISOString() : null,
                        "lastUpdatedDate": obj.lastUpdatedDate ? obj.lastUpdatedDate.toISOString(): null,
                        "oswStatus": obj.OSWStatus
                    };
                });
                
                res.status(200).json({oswInfo : oswInfo});
            }
        }).catch((err) => {
            logger.info("Error while Retrieving OSW info from DB: " + err);
            responseArr.push(err);
            output.errors = responseArr;
            res.status(500).json(output)
        });
    },
};
