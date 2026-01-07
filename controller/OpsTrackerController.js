var queryFactory = require('../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var exec = require('exec');
var fs = require('fs');
var readline = require('readline');
var stream = require('stream');
var moment = require('moment');
global.path = require('path')
const oracledb = require('oracledb');
var createPMList = require('../model/PmList');
var contactModel = require('../model/SwitchContact');
const SitesData = require('../model/SitesData');

module.exports = {
	getMarketsandSubMarketsList: function (req, res, next) {
		logger.debug("## IOP ## => Getting Markets and SubMarkets Lists :");
		let authHeader = config.app.authHeader;
		let output = {};
		let resArray = new Array();

		var url = config.opsTrackerService.url;
		var args = {
			parameters: {
				api_recordtype: "c2region",
				api_size: 0,
				api_fields: 'area,region'
			},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json"
			}
		};

		restClient.get(url, args, function (data, response) {
			logger.debug("## IOP ## => Data Retrived :");
			if (data && data.data && data.data.listitems && data.data.listitems.length > 0) {
				logger.debug(`## IOP ## => Received ${data.data.listitems.length} Markets and SubMarkets List :`);
				let opsData = data.data.listitems;
				return res.status(200).json(opsData);
			} else {
				logger.debug("## IOP ## => No data found for the manager ");
				let err = new error('500', 'Internal Server Error', "Server has not returned Market/Submarket List");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## IOP ## => Something went wrong while fetching the Market/Submarket List data ");
			let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the List");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	getRelatedVendors: function (req, res, next) {
		logger.debug("## Opstracker ## => Getting Related Data Vendors :");
		let keyword = req.query.keyword;
		let authHeader = config.app.authHeader;
		let output = {};
		let resArray = new Array();

		var url = `${config.opsTrackerService.baseUrl}/c2/Agents/c2/agent_gettypeahead_json.php?CFD_SEARCH_K=VENDORS&CFD_SEARCH_Q=${keyword}&CFD_SEARCH_MAX_SW=&CFD_SEARCH_MAX_C=&CFD_SEARCH_F=`
		var args = {
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json"
			}
		};

		restClient.get(url, args, function (data, response) {
			logger.debug("## Opstracker ## => Data Retrived :");
			if (data && data['list-values'] && data['list-values'].length > 0) {
				logger.debug(`## Opstracker ## => Received Related Vendor Companies :`);
				let opsData = data['list-values'];
				return res.status(200).json({"data": opsData});
			} else {
				logger.debug("## Opstracker ## => No data found");
				let err = new error('500', 'Internal Server Error', "Server has not returned any response");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## IOP ## => Something went wrong while fetching the data ");
			let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the data");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	getRelatedVendorsVP: function (req, res, next) {
		logger.debug("## VP DB ## => Getting Related Data Vendors :");
		let keyword = req.query.keyword;
		
		let output = {};
		let resArray = new Array();
		let query = queryFactory.fetchQuery('getRelatedVendors');
		oraUtil.execute(query, { keyword }, function (err, result) {
			if (err) {
				logger.debug("Server has not returned any response");
				let err = new error('500', 'Internal Server Error', "Server has not returned any response");
				resArray.push(err);
				output.errors = resArray;
				return res.status(500).json(output);
			}
			else {
				if(result && result.length == 0){
				let obj = 	{
						"display": `<&TOT&>No entries starting with '${keyword}' found.`,
						"value": ""
					}
					return res.status(200).json({"data": [obj]});
				}
				if(result && result.length >0){
				logger.debug(`## VP DB ## => Received Related Vendors :`);
				let opsData = result;
				let total = {
					"display" : `<&TOT&>${result.length} 'contains' matches shown above.`,
					"value" : ""
				}
				opsData.push(total);
				return res.status(200).json({"data": opsData});
				}
			}
		});
	},
	getRelatedUsers: function (req, res, next) {
		logger.debug("## Opstracker ## => Getting Related Data Users :");
		let keyword = req.query.keyword;
		let authHeader = config.app.authHeader;
		let output = {};
		let resArray = new Array();

		var url = `${config.opsTrackerService.baseUrl}/c2/Agents/c2/agent_gettypeahead_json.php?CFD_SEARCH_K=VA_USER_PARMS&CFD_SEARCH_Q=${keyword}&CFD_SEARCH_MAX_SW=&CFD_SEARCH_MAX_C=&CFD_SEARCH_F=`
		var args = {
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json"
			}
		};

		restClient.get(url, args, function (data, response) {
			logger.debug("## Opstracker ## => Data Retrived :");
			if (data && data['list-values'] && data['list-values'].length > 0) {
				logger.debug(`## Opstracker ## => Received Related Users :`);
				let opsData = data['list-values'];
				return res.status(200).json({"data": opsData});
			} else {
				logger.debug("## Opstracker ## => No data found");
				let err = new error('500', 'Internal Server Error', "Server has not returned any response");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## IOP ## => Something went wrong while fetching the data ");
			let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the data");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	getRelatedUsersVP: function (req, res, next) {
		logger.debug("## VP DB ## => Getting Related Data Users :");
		let keyword = req.query.keyword;
		
		let output = {};
		let resArray = new Array();
		let query = queryFactory.fetchQuery('getRelatedUsers');
		oraUtil.execute(query, { keyword }, function (err, result) {
			if (err) {
				logger.debug("Server has not returned any response");
				let err = new error('500', 'Internal Server Error', "Server has not returned any response");
				resArray.push(err);
				output.errors = resArray;
				return res.status(500).json(output);
			}
			else {
				if(result && result.length == 0){
				let obj = 	{
						"display": `<&TOT&>No entries starting with '${keyword}' found.`,
						"value": ""
					}
					return res.status(200).json({"data": [obj]});
				}
				if(result && result.length >0){
				logger.debug(`## VP DB ## => Received Related Users :`);
				let opsData = result;
				let total = {
					"display" : `<&TOT&>${result.length} 'contains' matches shown above.`,
					"value" : ""
				}
				opsData.push(total);
				return res.status(200).json({"data": opsData});
				}
			}
		});
	},
	getVendorProfile: function (req, res, next) {
		logger.debug("## Opstracker ## => Getting Related Data Vendor Profile :");
		let authHeader = config.app.authHeader;
		let vendorId = req.query.vendorId;
		let output = {};
		let resArray = new Array();

		var url = `${config.opsTrackerService.url}?api_recordtype=c2vzwvendor&api_size=0&api_fields=*&api_where_1[key]=vendor_id&api_where_1[operator]=equals&api_where_1[value]=${vendorId}`
		var args = {
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json"
			}
		};

		restClient.get(url, args, function (data, response) {
			logger.debug("## Opstracker ## => Data Retrived :");
			if (data && data.data && data.data.listitems && data.data.listitems.length > 0) {
				logger.debug(`## Opstracker ## => Received Related Vendor Company Profile :`);
				let opsData = data.data.listitems;
				return res.status(200).json({"data": opsData});
			} else {
				logger.debug("## Opstracker ## => No data found");
				let err = new error('500', 'Internal Server Error', "Server has not returned any response");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## IOP ## => Something went wrong while fetching the data ");
			let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the data");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	getVendorProfileVP: function (req, res, next) {
		logger.debug("## VP DB ## => Getting Related Data Vendor Profile :");
		let vendorId = req.query.vendorId;
		
		let output = {};
		let resArray = new Array();
		let query = queryFactory.fetchQuery('getVendorProfile');
		oraUtil.execute(query, { vendorId }, function (err, result) {
			if (err) {
				logger.debug("Server has not returned any response");
				let err = new error('500', 'Internal Server Error', "Server has not returned any response");
				resArray.push(err);
				output.errors = resArray;
				return res.status(500).json(output);
			}
			else {
				if(result && result.length >0){
				logger.debug(`## VP DB ## => Received Related Users :`);
				let resultData = result[0];
				let opsData = {...result[0], ivr_domain : "", vendor_portal: 1, is_disabled : resultData.is_disabled == "Y" ? 1 : 0, city : resultData.city ? resultData.city  : "", zip : resultData.zip ? resultData.zip : "", address : resultData.address ? resultData.address : "", phone : resultData.phone ? resultData.phone : ""};
				return res.status(200).json({"data": [opsData]});
				}
			}
		});
	},
	getSwitchContacts: function (req, res, next) {
		var output = {};
		var resArray = [];
		var switchUnid = req.params.switchUnid;
		var url = config.opsTrackerService.contactUrl;
		let role = req.query.role ? req.query.role.toUpperCase() : "";
		var args = {
			headers: {
				"Accept": "application/json",
				"Authorization": config.app.authHeader,
				"Content-Type": "application/json"

			},
			parameters: {
				"unid": switchUnid
			}
		};

		restClient.get(url, args, function (data, response) {
			if (data && data.data) {
				if (data.data.mgr_info) {
					var mgrs = data.data.mgr_info;
					for (var i = 0; i < mgrs.length; i++) {
						var o = new contactModel(mgrs[i]);
						o.role = "Switch Manager";
						resArray.push(o);
					}
				}
				if (data.data.tech_info && role !== "VZB") {
					var techs = data.data.tech_info;
					for (var j = 0; j < techs.length; j++) {
						var o = new contactModel(techs[j]);
						o.role = "Switch Technician";
						o.mgr_id = techs[j].manager_id
						resArray.push(o);
					}
				}
				output.contacts = resArray;
				res.status(200).json(output);
			} else {
				output.contacts = [];
				res.status(200).json(output);
			}
		}, function (err) {
			logger.debug("## IOP ## => Something went wrong while fetching the Switch Contact details ");
			let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the List");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);

		});
	},
	bulkUpdateVendorData: function (req, res, next) {
		logger.debug("## IOP ## => bulk updating vendor data :");
		let authHeader = config.app.authHeader;
		let output = {};
		let resArray = new Array();

		var url = config.opsTrackerService.url.split('rest')[0] + 'vzw/vendorpmassignments.php';
		var args = {
			data: { 'assignments': req.body.data },
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json"
			}
		};

		restClient.post(url, args, function (data, response) {
			logger.debug("## IOP ## => Data Retrived :");
			if (data) {
				let resultmsg = data.resultmessage.split('.')
				resultmsg[1] = resultmsg[1].trim()
				data.resultmessage = resultmsg[0] + '. ' + resultmsg[1].split(' ')[1] + ' ' + resultmsg[1].split(' ')[0] + ' ' + resultmsg[1].split(' ')[2]
				logger.debug(`## IOP ## =>Updated vendor data :`);
				return res.status(200).json(data);
			} else {
				logger.debug("## IOP ## => Error while updating vendor data ");
				let err = new error('500', 'Internal Server Error', "Server Error while updating vendor data");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## IOP ## => Something went wrong while updating vendor data ");
			let err1 = new error("500", "Internal server error", "Internal server Error while updating vendor data");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	getAttachmentsListFromOpstracker: function (req, res, next) {
		logger.debug("## Opstracker ## => getting attachments list by unid :");
		let authHeader = config.app.authHeader;
		let unid = req.query.unid || null;
		let output = {};
		let resArray = new Array();

		if (_.isEmpty(unid) || unid == 'undefined' || unid == null) {
			var err = new error("400", "Bad Request", "inspection unid cannot be null/undefined/empty");
			resArray.push(err);
			output.errors = resArray;
			return res.status(400).json(output);
		}

		var url = config.opsTrackerService.getAttachmentsInfo;
		var args = {
			parameters: {
				unid
			},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json"
			}
		};

		restClient.get(url, args, function (data, response) {
			logger.debug("## Opstracker ## =>attachemnts data Retrived :");
			if (data && data.resultmessage == 'Success') {
				return res.status(200).json({ attachmentsList: data.data });
			} else {
				logger.debug("## Opstracker ## => Error while getting attachments data ");
				let err = new error('500', 'Internal Server Error', "Server Error while getting attachments data");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## Opstracker ## => Something went wrong while getting attachments data ");
			let err1 = new error("500", "Internal server error", "Internal server Error while getting attachments data");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	getIssues: function (req, res, next) {
		logger.debug("## Opstracker ## => getting issues list by unid :");
		let authHeader = config.app.authHeader;
		let unid = req.query.unid || null;
		let output = {};
		let resArray = new Array();

		if (_.isEmpty(unid) || unid == 'undefined' || unid == null) {
			var err = new error("400", "Bad Request", "Unid cannot be null/undefined/empty");
			resArray.push(err);
			output.errors = resArray;
			return res.status(400).json(output);
		}
		var url = "";
		if(routeToIop == 'Y'){
		 		 url = `${config.iopServiceUrl}/vwrs/issues?api_recordtype=c2siteissue&api_fields=*&api_blankdefaultdates=1&api_where_1[key]=site_universalid&api_where_1[operator]=equals&api_where_1[value]=${unid}&api_where_2[condition]=and&api_where_2[key]=status&api_where_2[operator]=not equal to&api_where_2[value]=Cancel Issue&api_where_3[condition]=and&api_where_3[key]=status&api_where_3[operator]=not equal to&api_where_3[value]=Cancelled&api_where_4[condition]=and&api_where_4[key]=status&api_where_4[operator]=not equal to&api_where_4[value]=Resolved`
		}else{
				 url = `${config.opsTrackerService.url}?api_recordtype=c2siteissue&api_fields=*&api_blankdefaultdates=1&api_where_1[key]=site_universalid&api_where_1[operator]=equals&api_where_1[value]=${unid}&api_where_2[condition]=and&api_where_2[key]=status&api_where_2[operator]=not equal to&api_where_2[value]=Cancel Issue&api_where_3[condition]=and&api_where_3[key]=status&api_where_3[operator]=not equal to&api_where_3[value]=Cancelled&api_where_4[condition]=and&api_where_4[key]=status&api_where_4[operator]=not equal to&api_where_4[value]=Resolved`
		}
		var args = {
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json",
				"IOPUSERID" : req.headers.iopuserid
			}
		};

		restClient.get(url, args, function (data, response) {
			logger.debug("## Opstracker ## => issues data Retrived :");
			if (data && data.resultmessage == 'Records retrieved successfully' && data.data && data.data.listitems) {
				var vendorIssues =  data.data.listitems.filter(vendor => vendor.responsible_for_issue && vendor.responsible_for_issue.toLowerCase() == "vendor")
				return res.status(200).json({ issues: vendorIssues});
			} else {
				logger.debug("## Opstracker ## => Error while getting Isuues data ");
				let err = new error('500', 'Internal Server Error', "Server Error while getting Isuues data");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## Opstracker ## => Something went wrong while getting Isuues data ");
			let err1 = new error("500", "Internal server error", "Internal server Error while getting Isuues data");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	downloadAttachmentFromOpstracker: function (req, res, next) {
		logger.debug("## Opstracker ## => getting attachment buffer data :");
		let authHeader = config.app.authHeader;

		let unid = req.query.unid || null;
		let name = req.query.name || null;
		let attachment_id = req.query.attachment_id || null;
		let routeToVWRSNative = req.query.routeToVWRSNative || null
		let attachemnt_type = req.query.attachemnt_type || null
		let output = {};
		let resArray = new Array();

		if (_.isEmpty(unid) || unid == 'undefined' || unid == null) {
			var err = new error("400", "Bad Request", "inspection unid cannot be null/undefined/empty");
			resArray.push(err);
			output.errors = resArray;
			return res.status(400).json(output);
		}
		if (_.isEmpty(name) || name == 'undefined' || name == null) {
			var err = new error("400", "Bad Request", "filename cannot be null/undefined/empty");
			resArray.push(err);
			output.errors = resArray;
			return res.status(400).json(output);
		}
        var url = "";
		if (routeToIop == 'Y') {
			if(routeToVWRSNative == 'Y') {
				url = `${config.iopServiceUrl}/vwrs/attachments/${attachemnt_type}/${unid}/download?attachment_id=${attachment_id}&file_name=${name}`
			} else {
				url = `${config.iopServiceUrl}/vwrs/attachments/${unid}/${name}`;
			}
		} else {
			url = config.opsTrackerService.downloadAttachment + unid + '/' + name;
		}
		var args = {
			parameters: {},
			headers: {
				"Authorization": authHeader,
				"IOPUSERID" : req.headers.iopuserid
			}
		};
		restClient.get(url, args, function (data, response) {
			logger.debug("## Opstracker ## => Attachment buffer Retrived :");
			if (data) {
				let buff = new Buffer(data);
				let base64data = `data:${response.headers['content-type']};base64,` + buff.toString('base64');
				return res.status(200).json({ data: base64data });
			} else {
				logger.debug("## Opstracker ## => Error while getting attachemnt buffer data ");
				let err = new error('500', 'Internal Server Error', "Server Error while getting attachemnt buffer data");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## Opstracker ## => Something went wrong while getting attachemnt bufferr data ");
			let err1 = new error("500", "Internal server error", "Internal server Error while getting attachemnt buffer data");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},

	getSwitchContactDatabyUNID: function (req, res, next) {
		logger.debug("## IOP ## => Getting switch contacts from switch UNID :");
		let authHeader = config.app.authHeader;
		let unid = req.query.unid || null
		let output = {};
		let resArray = new Array();

		if (_.isEmpty(unid) || unid == 'undefined' || unid == 'null') {
			logger.debug("## IOP ## => Required field unid cannot be null/undefined");
			var err = new error("400", "Bad Request", "Required field unid cannot be null/undefined");
			resArray.push(err);
			output.errors = resArray;
			return res.status(400).json(output);
		}

		var url = config.opsTrackerService.url.split('rest')[0] + 'vzw/getSwitchContactInfo.php';
		var args = {
			parameters: {
				unid
			},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json"
			}
		};

		logger.info(url, args);

		restClient.get(url, args, function (data, response) {
			logger.debug("## IOP ## =>Contacts Data Retrived :");
			if (data && data.data && data.data.mgr_info && data.data.tech_info) {
				let contacts = [];
				if (data.data.mgr_info && data.data.mgr_info.length > 0) {
					let contact = {
						"role": "Switch Manager", //Technician
						"name": null,
						"title": null,
						"email": null,
						"phone": null,
						"mgr_id": null,
						"tech_id": null,
						"altphone": null
					}
					data.data.mgr_info.forEach(mgr => {
						contacts.push({
							...contact,
							"name": mgr.name,
							"title": mgr.title,
							"email": mgr.email,
							"phone": mgr.phone,
							"mgr_id": mgr.mgr_id,
							"tech_id": "",
							"altphone": mgr.alt_phone
						});
					})
				}
				if (data.data.tech_info && data.data.tech_info.length > 0) {
					let contact = {
						"role": "Switch Technician",
						"name": null,
						"title": null,
						"email": null,
						"phone": null,
						"mgr_id": null,
						"tech_id": null,
						"altphone": null
					}
					data.data.tech_info.forEach(tech => {
						contacts.push({
							...contact,
							"name": tech.name,
							"title": tech.title,
							"email": tech.email,
							"phone": tech.phone,
							"mgr_id": tech.manager_id,
							"tech_id": tech.tech_id,
							"altphone": tech.alt_phone
						});
					})
				}
				logger.debug(`## IOP ## => Contacts Received ${contacts.length} contacts List :`);
				return res.status(200).json({ contacts });
			} else {
				logger.debug("## IOP ## => No data found for the switch ");
				let err = new error('500', 'Internal Server Error', "Server has not returned contacts List");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## IOP ## => Something went wrong while fetching the Market/Submarket List data ");
			let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the List");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	getSiteOrSwitchList: function (req, res, next) {
		logger.debug(" Getting Site/Switch list for Market, SubMarket, managerId, PMType :");
		let output = {};
		let resArray = new Array();

		let market = req.query.market ? req.query.market : null;
		let submarket = req.query.submarket ? req.query.submarket : null;
		let mgrid = req.query.mgrId ? req.query.mgrId : null;
		let etype = req.query.pmType ? req.query.pmType : null;
		let location = req.query.location ? req.query.location : null;
		let SiteUnid = req.query.siteUnid ? req.query.siteUnid : null;
		let pmTypeItemId = null;
		// switch type is not yet defined. After adding it in the opsTracker API call replace 'custom_switchEquipment' below with the reuired value
		(location && location == 'SITE') ? location = 'custom_siteEquipment' : ((location && location == 'SWITCH') ? location = 'custom_switchEquipment' : location = null);

		if (!SiteUnid) {

			if (_.isEmpty(market) || market == 'undefined' || market == 'null') {
				var err = new error("400", "Bad Request", "Required field market cannot be null/undefined");
				resArray.push(err);
				output.errors = resArray;
				return res.status(400).json(output);
			} else {
				market = market.toUpperCase();
			}

			if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == 'null') {
				var err = new error("400", "Bad Request", "Required field subMarket cannot be null/undefined");
				resArray.push(err);
				output.errors = resArray;
				return res.status(400).json(output);
			} else {
				submarket = submarket.toUpperCase();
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
			}

			if (_.isEmpty(mgrid) || mgrid == 'undefined' || mgrid == 'null') {
				if (['POLE', 'TOWER'].includes(etype)) {
					mgrid = ''
				} else {
					var err = new error("400", "Bad Request", "Required field Manager cannot be null/undefined");
					resArray.push(err);
					output.errors = resArray;
					return res.status(400).json(output);
				}
			} else {
				mgrid = mgrid.toUpperCase();
			}

			if (_.isEmpty(location) || location == 'undefined' || location == 'null') {
				var err = new error("400", "Bad Request", "Required field Location cannot be null/undefined");
				resArray.push(err);
				output.errors = resArray;
				return res.status(400).json(output);
			} else {
				location = location.toUpperCase();
			}
		}

		let url = config.opsTrackerService.url;
		let args = {
			parameters: {
				api_recordtype: location,
				etype
			},
			headers: {
				"Accept": "application/json",
				"Authorization": config.app.authHeader,
				"Content-Type": "application/json"
			}
		};

		let sitesList = [];
		let lastCompletedSites = {};
		if (['POLE', 'TOWER'].includes(etype)) {
			mgrid = ''
		}

		if (SiteUnid) {
			args.parameters = { ...args.parameters, SiteUnid }
		} else {
			args.parameters = { ...args.parameters, market, submarket, mgrid }
		}
		if(config.replaceOPSAPITOIOP === 'Y'){
			url= config.iopServiceUrl + `/sitenest/iop/api/opsinv/equipmentInfo/${etype}`
			if (SiteUnid) {
				args.parameters = { site_unid : SiteUnid }
			} else {
				args.parameters = { area: market, region: submarket, mgr_id: mgrid }
			}
		}
		async.series([
			(callback) => {
				if (['POLE', 'TOWER'].includes(etype)) {
					callback()
				} else {
					logger.info("Getting all lastPM Dates users");
					let query = queryFactory.fetchQuery('getLastPMDateSites');
					let responseArr = new Array();
					let output = {};
					let params = { submarket, pmTypeItemId };

					oraUtil.execute(query, params, function (err, result) {
						if (err) {
							logger.debug(" No po bussiness info found ");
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
							logger.debug("Getting all PM Completed Values:" + lastCompletedSites.length + 'items');
							callback();
						}
					});
				}
			},
			(callback) => {
				restClient.get(url, args, function (data, response) {
					if (data && data.data && data.data.listitems && data.data.listitems.length >= 0) {
						let list = JSON.parse(JSON.stringify(data.data));
						if (list.listitems.length) {
							list['filteredList'] = list.listitems.filter(site => {
								let inspection_type = '';
								let derived_last_inspection_type = ''

								let GO95Filter = true;
								let towerFilter = true;

								if (etype == 'POLE' && site.equipmentinfo.length > 0) {
									site.equipmentinfo = site.equipmentinfo.map(eq => {
										inspection_type = '';
										derived_last_inspection_type = '';
										let todayYear = moment().year();
										let patrol = moment(eq.next_pole_patrol_insp.split(' ')[0], 'YYYY-MM-DD').year() - todayYear;
										let detailed = moment(eq.next_pole_detailed_insp.split(' ')[0], 'YYYY-MM-DD').year() - todayYear;

										if ((detailed > patrol) || site.go95_fire_zone_sector == "1") {
											inspection_type = 'PATROL';
										} else {
											inspection_type = 'DETAILED';
										}

										patrol = todayYear - moment(eq.last_pole_patrol_insp.split(' ')[0], 'YYYY-MM-DD').year();
										detailed = todayYear - moment(eq.last_pole_detailed_insp.split(' ')[0], 'YYYY-MM-DD').year();
										((detailed > patrol) || site.go95_fire_zone_sector == "1") ? derived_last_inspection_type = 'PATROL' : derived_last_inspection_type = 'DETAILED'

										eq = { ...eq, inspection_type, derived_last_inspection_type }
										if (!eq.go95_audit_required) GO95Filter = false;
										return eq
									})

								}
								let lastPMCompletedDate = lastCompletedSites[site.meta_universalid] || null;
								if (lastPMCompletedDate) {
									site['LAST_COMPLETED_DATE'] = lastPMCompletedDate.LAST_COMPLETED_DATE
								} else {
									site['LAST_COMPLETED_DATE'] = null
								}
								let siteDetails = { ...site }
								let towerTypesList = ["guyed structure", "monopole", "pole", "self support", "self support (lattice)", "stealth structure (guyed)", "stealth structure (self support)", "tower", "utility pole/tower"];
								if (etype == 'POLE' && site.equipmentinfo.length == 0) {
									GO95Filter = false;
								}
								if (etype == 'TOWER' && (site.equipmentinfo.length == 0 || !towerTypesList.includes(site.equipmentinfo[0].towertype.toLowerCase()) || site.equipmentinfo.filter(i => i.tower_managed_by.toUpperCase().includes('VERIZON')).length == 0)) {
									towerFilter = false;
								}
								site.ps_loc = site.ps_loc * 1 ? site.ps_loc * 1 + '' : site.ps_loc
								return ((siteDetails.site_status).toLowerCase() !== 'decommissioned') && GO95Filter && towerFilter
							})
						}
						/*if(list.listitems.length) {
							list['filteredList'] = list.listitems.filter(item => {
								let GO95Filter = true;
								let towerFilter = true;
								if(etype == 'POLE' && item.equipmentinfo.length==0) {
									GO95Filter = false;
								}
								if(etype == 'TOWER' && (item.equipmentinfo.length==0 || !towerTypesList.includes(item.equipmentinfo[0].towertype.toLowerCase()) || item.equipmentinfo.filter(i => i.tower_managed_by.toUpperCase().includes('VERIZON')).length==0)) {
									GO95Filter = false;
								}
								return ((item.site_status).toLowerCase() !== 'decommissioned') && GO95Filter
							})
						}*/
						delete list.listitems;
						list.listcount = list['filteredList']?.length || 0
						sitesList = list
						callback();
					} else {
						logger.debug(" No data found for Site/Switch List ");
						let err = new error('500', 'Internal Server Error', "Server has not returned Site/Switch values");
						resArray.push(err);
						output.errors = resArray;
						callback(err);
					}
				}, function (err) {
					let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the Site/Switch List");
					resArray.push(err1);
					output.errors = resArray;
					callback(err1);
				});
			}], (err, result) => {
				if (err) {
					return res.status(err.status).json(output);
				} else {
					output = { ...sitesList };
					if(config.PMList.erpjob==='Y'){output['filteredList']=output['filteredList']?.filter(i=>i.mdg_id && i.company_code && i.mdg_id!=="" && i.company_code !== "") || []}
					return res.status(200).json(output);
				}
			});
	},
	getVendors: function (req, res, next) {
		logger.debug("## Opstracker ## => getting vendor data list by market, submarket :");
		let authHeader = config.app.authHeader;
		let output = {};
		let resArray = new Array();

		let market = req.query.market ? req.query.market : null;
		let subMarket = req.query.submarket ? req.query.submarket : null;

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

		let url = config.opsTrackerService.url;
		let args = {
			parameters: {
				api_recordtype: "c2vzwvendor",
				api_size: 0,
				api_fields: 'vendor_id,service_email,vendor_sponsor_id,vendor_name,vendor_category,peoplesoft_id,vendor_portal,phone,meta_universalid,mdg_id',
				'api_where_1[key]': 'area',
				'api_where_1[operator]': 'equals',
				'api_where_1[value]': market,
				'api_where_2[condition]': 'and',
				'api_where_2[key]': 'region',
				'api_where_2[operator]': 'equals',
				'api_where_2[value]': subMarket
			},
			headers: {
				"Accept": "application/json",
				"Authorization": config.app.authHeader,
				"Content-Type": "application/json"
			}
		};

		restClient.get(url, args, function (data, response) {
			logger.debug("## Opstracker ## =>vendor data Retrived :");
			if (data && data.data && data.data.listitems && data.data.listitems.length > 0) {
				return res.status(200).json({ vendors: data.data.listitems });
			} else {
				logger.debug("## Opstracker ## => Error while getting vendor data ");
				let err = new error('500', 'Internal Server Error', "Server Error while getting vendor data");
				resArray.push(err);
				output.errors = resArray;
				res.status(500).json(output);
			}
		}, function (err) {
			logger.debug("## Opstracker ## => Something went wrong while getting vendor data ");
			let err1 = new error("500", "Internal server error", "Internal server Error while getting vendor data");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},

	getPMListDropDownData: function (req, res, next) {
		logger.debug("## IOP ## => Getting GROUP, FE&MGR, VENDORS list for Market, SubMarket :");
		let output = {};
		let resArray = new Array();

		let market = req.query.market ? req.query.market : null;
		let subMarket = req.query.submarket ? req.query.submarket : null;
		let managerId = req.query.managerId ? req.query.managerId : null;
		let source = req.query.source ? req.query.source.toLowerCase() : null;
		let wbs=[];
		let FeandMgrs, vendors, poEmailDetails, poBusinessDetails, expenseProjId, pmListNames = [null, null, null, null, null, null];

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
			if (source != 'vendorportal') {
				logger.debug("## IOP ## => Required field managerId cannot be null/undefined");
				var err = new error("400", "Bad Request", "Required field managerId cannot be null/undefined");
				resArray.push(err);
				output.errors = resArray;
				return res.status(400).json(output);
			}
		} else {
			managerId = managerId.toUpperCase();
		}


		async.parallel([
			(callback) => {
				if (source == 'vendorportal') {
					vendors = []
					callback()
				} else {
					let url = config.opsTrackerService.url;
					let args = {
						parameters: {
							api_recordtype: "c2vzwvendor",
							api_size: 0,
							api_fields: 'vendor_id,service_email,vendor_sponsor_id,vendor_name,vendor_category,peoplesoft_id,vendor_portal,phone,mdg_id',
							'api_where_1[key]': 'area',
							'api_where_1[operator]': 'equals',
							'api_where_1[value]': market,
							'api_where_2[condition]': 'and',
							'api_where_2[key]': 'region',
							'api_where_2[operator]': 'equals',
							'api_where_2[value]': subMarket,
							'api_where_3[condition]': 'and',
							'api_where_3[key]': 'is_disabled',
							'api_where_3[operator]': 'equals',
							'api_where_3[value]': '0'
						},
						headers: {
							"Accept": "application/json",
							"Authorization": config.app.authHeader,
							"Content-Type": "application/json"
						}
					};
					if(config.vendorManagementAPITOIOP === 'Y'){
						url= config.iopServiceUrl + `/vendor-management/vendors/area/${encodeURIComponent(market)}/market/${encodeURIComponent(subMarket)}`
						args.parameters = {}
					}
					logger.info("url: " + url)
					restClient.get(url, args, function (data, response) {
						logger.debug("## IOP ## => Recieved vendors Data")
						if (data && data.data && data.data.listitems && data.data.listitems.length >= 0) {
							vendors = JSON.parse(JSON.stringify(data.data.listitems));
							callback();
						} else if (config.vendorManagementAPITOIOP === 'Y' && data?.data?.length > 0) {
							vendors = data.data.map(v =>({
								"vendor_id": v.vendorId || "",
								"service_email": v.serviceEmail || "",
								"vendor_sponsor_id": v.vendorSponsorId || "",
								"vendor_name": v.vendorName || "",
								"vendor_category":v.vendorCategory || "",
								"peoplesoft_id": "",
								"vendor_portal": v.vendorPortal || "",
								"phone": v.phone || "",
								"meta_universalid": v.metaUniversalId || "",
								"mdg_id": v.mdgId || ""
							}))
							callback();

						} else {
							logger.debug("## IOP ## => No data found for vendors ");
							let err = new error('500', 'Internal Server Error', "Server has not returned vendor field values");
							resArray.push(err);
							output.errors = resArray;
							callback(err);
						}
					}, function (err) {
						logger.debug("## IOP ## => Internal server error occured while fetching the vendors ");
						let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the vendors");
						resArray.push(err1);
						output.errors = resArray;
						res.status(500).json(output);
					});
				}
			},
			(callback) => {
				if (source == 'vendorportal') {
					expenseProjId = [];
					wbs=[];
					callback()
				} else {
					let url = '';
					if(routeToIop == 'Y'){
					 url = `${config.iopServiceUrl}/vwrs/wbsIds?submarket=${subMarket}&mgrid=${managerId}`;
					}else{
					 url = config.opsTrackerService.url;
					}
                    let params = {
						api_recordtype: "custom_expenseProjectIDs", submarket: subMarket, mgrid: managerId
					}
					let args = {
						parameters: routeToIop == 'Y' ? {} : params,
						headers: {
							"Accept": "application/json",
							"Authorization": config.app.authHeader,
							"Content-Type": "application/json",
							"IOPUSERID" : managerId
						}
					};
					expenseProjId = [];

					restClient.get(url, args, function (data, response) {
						logger.debug("## IOP ## => Recieved ExpenseProjId at submarket level")
					if (data && data.data && data.data.listitems && Object.keys(data.data.listitems).length > 0) {
                 		let expenseResp = data.data.listitems
                		if(expenseResp["wbscodes"]){
						wbs=expenseResp['wbscodes'];
						delete expenseResp.wbscodes
                		}
                		expenseProjId = Object.values(expenseResp)
							callback();
						} else {
							logger.debug("## IOP ## => No data found for vendors ");
							let err = new error('500', 'Internal Server Error', "Server has not returned empty ExpenseProjId data for subMarket field values");
							resArray.push(err);
							output.errors = resArray;
							callback(err);
						}
					}, function (err) {
						logger.debug("## IOP ## => Internal server error occured while fetching the ExpenseProjIds ");
						let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the ExpenseProjIds");
						resArray.push(err1);
						output.errors = resArray;
						res.status(500).json(output);
					});
				}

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
						'api_where_1[value]': market,
						'api_where_2[condition]': 'and',
						'api_where_2[key]': 'region',
						'api_where_2[operator]': 'equals',
						'api_where_2[value]': subMarket,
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
					url= config.iopServiceUrl + `/contact/users?market=${market}&submarket=${subMarket}`
					args.parameters = {}
				}
				logger.info("url: "+ url)
				restClient.get(url, args, function (data, response) {
					if (data && data.data && data.data.listitems && data.data.listitems.length >= 0) {
						FeandMgrs = JSON.parse(JSON.stringify(data.data.listitems));						
						let managersList = FeandMgrs.filter(i => i.title.toUpperCase() =='SR MGR-NTWK OPERATIONS' || i.title.toUpperCase() == 'SR MGR-NTWK PERF' || i.title.toUpperCase() == 'ASSOC DIR-NTWK OPERATIONS' || i.title.toUpperCase() == 'ASSOC DIR-NTWK PERF');
						let managerNames = managersList.map(i => i.userid.toUpperCase());
						managersList = managersList.concat(FeandMgrs.filter(i => managerNames.includes(i.managerid.toUpperCase())));
						if (source && source == 'managepmvendor') {
							FeandMgrs = FeandMgrs.filter(user => {
								user.userid = user.userid.toLowerCase()
								user.managerid = user.managerid.toLowerCase()
								return (user.title.toUpperCase() == 'Sr Mgr-Ntwk Operations'.toUpperCase() || user.title.toUpperCase() == 'SR MGR-NTWK PERF' || user.title.toUpperCase() == 'Assoc Dir-Ntwk Operations'.toUpperCase() || user.title.toUpperCase() == 'ASSOC DIR-NTWK PERF')
							});
						} else {
							if (source && source == 'vendorportal') {
								FeandMgrs = managersList
							} else {
								FeandMgrs = FeandMgrs.filter(user => {
									user.userid = user.userid.toLowerCase()
									user.managerid = user.managerid.toLowerCase()
									return ((user.managerid.toUpperCase() == managerId) || (user.userid.toUpperCase() == managerId))
								});
							}
						}
						FeandMgrs = FeandMgrs.map(user =>{
							return{
							...user,
							userid : user.userid.toLowerCase(),
							managerid : user.managerid.toLowerCase(),
							title:user.title.toUpperCase() == 'ASSOC DIR-NTWK OPERATIONS' ? 'Sr Mgr-Ntwk Operations' :  user.title.toUpperCase() == 'ASSOC DIR-NTWK PERF' ? 'Sr Mgr-Ntwk Perf' : user.title
							}
						})
						callback();
					} else {
						logger.debug(" No data found for vendors ");
						let err = new error('500', 'Internal Server Error', "Server has not returned buyer field values");
						resArray.push(err);
						output.errors = resArray;
						callback(err);
					}
				}, function (err) {
					let err1 = new error("500", "Internal server error", "Internal server error occured while fetching the FE&Managers");
					resArray.push(err1);
					output.errors = resArray;
					res.status(500).json(output);
				});
			},
			(callback) => {
				// The previous conditional structure was redundant; simplified to always set pmListNames to []
				pmListNames = [];
				callback();
			}
		], (err, result) => {
			if (err) {
				output.errors = resArray;
				return res.status(err.status).json(output);
			} else {
				output.fieldsList = { vendors, pmListNames, 'feandmgrs': FeandMgrs, expenseProjId,'wbscodes' : wbs };
				return res.status(200).json(output);
			}
		});
	},
	getMarketRefToUpdate:function(req,res,next){
		let self=this;
		logger.info("## VP ## => Getting Market ref data :");
        var query = queryFactory.fetchQuery('getMarketRefData');
        let output = {};
        let params = {};
        let resArray = new Array();
        oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
            if (err || result.length == 0) {
				logger.info("Error while getting market data: " + err);
                err = new error("500", "Internal Server Error", "Error while getting market ref data");
                resArray.push(err);
                output.error = resArray;
            } else {
                logger.info(outbinds, rowsAffected, result)
				self.updateVendorCompanyRef({result : result},res,next)
			}
        });
		},
	updateVendorCompanyRef: function (req, res, next) {
		let resArray = new Array();
		let authHeader = config.app.authHeader;
		let result= [];
		let output = {};

		if(req && req.result && req.result.length > 0){
			result = req.result
		}
		else{
			result.push({
				MARKET : req.query.market,
				SUB_MARKET : req.query.submarket
			})
		}
		if(req && req.query)
		{
		let { market, submarket } = req.query || {}
		if (_.isEmpty(market) || market == 'undefined' || market == 'null') {
			logger.info("## Update Vendor ## => Required field market cannot be null/undefined");
			var err = new error(400, "Bad Request", "Required field market cannot be null/undefined");
			resArray.push(err);
			output.errors = resArray;
			return res.status(400).json(output);
		} 

		if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == 'null') {
			logger.info("## Update Vendor ## => Required field submarket cannot be null/undefined");
			var err = new error(400, "Bad Request", "Required field submarket cannot be null/undefined");
			resArray.push(err);
			output.errors = resArray;
			return res.status(400).json(output);
		} }
		var args = {
			parameters: {},
			headers: {
				"Accept": "application/json",
				"Authorization": authHeader,
				"Content-Type": "application/json"
			}
		};
		let noOfRows = 0;
		for (let i = 0; i < result.length; i++) {	
			
		let url = `${config.opsTrackerService.url}?api_recordtype=c2vzwvendor&api_size=0&api_fields=*&api_where_1[key]=area&api_where_1[operator]=equals&api_where_1[value]=${result[i].MARKET}&api_where_2[condition]=and&api_where_2[key]=region&api_where_2[operator]=equals&api_where_2[value]=${result[i].SUB_MARKET}`;
		if(config.vendorManagementAPITOIOP === 'Y'){
			url= config.iopServiceUrl + `/vendor-management/vendors/area/${encodeURIComponent(result[i].MARKET)}/market/${encodeURIComponent(result[i].SUB_MARKET)}`
			args.parameters = {}
		}
		logger.info("url: " + url)

		restClient.get(url, args, function (data, response) {
			logger.info("## opstracker ## => Data Retrived :");
			noOfRows += 1;
			if ((config.vendorManagementAPITOIOP === 'Y' && data?.data?.length > 0) || (data && data.data && data.data.listitems && data.data.listitems.length > 0)) {
				logger.info(`## opstracker ## => Received ${data.data?.listitems?.length} Vendors for ${result[i].MARKET} Market ${result[i].SUB_MARKET} and SubMarket`);
				let opsData = []
				if (config.vendorManagementAPITOIOP === 'Y') {
					opsData = data.data.map(v => ({
						"vendor_id": v.vendorId || "",
						"service_email": v.serviceEmail || "",
						"vendor_sponsor_id": v.vendorSponsorId || "",
						"vendor_name": v.vendorName || "",
						"vendor_category": v.vendorCategory || "",
						"peoplesoft_id": "",
						"vendor_portal": v.vendorPortal || "",
						"phone": v.phone || "",
						"meta_universalid": v.metaUniversalId || "",
						"mdg_id": v.mdgId || "",
						"area" : v.area || "",
						"region" : v.region || "",
						"address": v.address || "",
						"city":v.city || "",
						"state" : v.state || "",
						"zip" : v.zip,
						"is_disabled" : v.isDisabled,
						"meta_createdby" : v.createdBy || "",
						"meta_lastupdateby" : v.modifiedBy || "",
						"can_see_group" : v.canSeeGroup || "",
						"pricing_macro_ant_tow" : v.pricingMacroAntTow || "",
						"pricing_small_cell" : v.pricingSmallCell || ""
					}))
				}
				else{
				 opsData = data.data.listitems;
				}
				logger.info("##Vendor Portal## - VendorCompanyRef info");
				var responseArr = new Array();
				let params = {};
				let count = opsData.length;
				opsData.forEach(data => {
					
					let {
						vendor_id,
						vendor_name,
						vendor_category,
						area,
						region,
						peoplesoft_id,
						service_email,
						phone,
						address,
						city,
						state,
						zip,
						vendor_sponsor_id, is_disabled, meta_createdby, meta_universalid, meta_lastupdateby, can_see_group, pricing_macro_ant_tow, mdg_id, pricing_small_cell
					} = data;
					let is_vendor_disabled = is_disabled == 1 ? 'Y' : 'N', is_group_visibility = can_see_group || 0, is_pricing_matrix = pricing_macro_ant_tow || 0, pricing_small_cell_matrix = pricing_small_cell || 0

					params = {
						VENDOR_ID: vendor_id,
						VENDOR_NAME: vendor_name,
						VENDOR_CATEGORY: vendor_category,
						VENDOR_AREA: area,
						VENDOR_REGION: region,
						VENDOR_PEOPLESOFTID: peoplesoft_id,
						VENDOR_SERVICE_EMAIL: service_email,
						VENDOR_CONTACT_INFO: phone,
						VENDOR_ADDRESS: address,
						VENDOR_CITY: city,
						VENDOR_STATE: state,
						VENDOR_ZIPCODE: zip,
						VENDOR_SPONSORID: vendor_sponsor_id,
						VENDOR_MDGID: mdg_id.trim(),
						IS_VENDOR_DISABLED: is_vendor_disabled,
						IS_VPAUTO_ENABLED: 'N',
						IS_PRICING_MATRIX: is_pricing_matrix,
						SMALLCELL_PRICING_MATRIX : pricing_small_cell_matrix,
						IS_GROUP_VISIBILITY: is_group_visibility,
						CREATED_BY: meta_createdby,
						LAST_UPDATED_BY: meta_lastupdateby,
						VENDOR_UUID: meta_universalid
					};

					var query = queryFactory.fetchQuery('updateVendorCompanyRef');
					// count = count-1;

					oraUtil.execute(query, params, function (err, result1, outBinds, rowsAffected) {
						count = count-1;
							if (err) {
								logger.info("Error saving the issue report info: " + err);
								responseArr.push(err);
								output.errors = responseArr;
							}
							else {
								logger.info("Successfully saved the Vendor info for vendor id: "+ vendor_id);
								if(count == 0 && noOfRows == result.length && res){ res.status(200).json({"output":"Data successfully inserted"}) };
							}
						},{ autoCommit: true, rollbackNeeded: true });
				});
			} else {
				logger.info("## opstracker ## => No data found for the Market " + result[i].MARKET + " and submarket " + result[i].SUB_MARKET);
				let err = new error('500', 'Internal Server Error', "Opstracker has not returned any data");
				resArray.push(err);
				output.errors = resArray;
				if(noOfRows == result.length && res) {res.status(500).json(output)};
			}
		}, function (err) {
			logger.info("## IOP ## => Something went wrong while fetching the Market/Submarket List data ",err);
			let err1 = new error(500, "Internal server error", "Internal server error occured while fetching the List");
			resArray.push(err1);
			output.errors = resArray;
			if(noOfRows == result.length && res) {res.status(500).json(output)};
		});
		}
    },

	updateResComments: function (req, res, next) {
        const meta_unid = req.query.meta_unid || null
        const comments = req.body.data.resolution_comments || null
        const customer_impact = req.body.data.customer_impact || null
        const resolution_type = req.body.data.resolution_type || null
		const user_id = req.body.data.user_id || null
        let output = {}
        let resArray = new Array();
        if (_.isEmpty(meta_unid) || meta_unid == 'undefined' || meta_unid == 'null' || meta_unid.trim().length === 0) {
            logger.debug("Error in updateResComments, Required field meta_universal_id cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field meta_universal_id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(customer_impact) || customer_impact == 'undefined' || customer_impact == 'null' || customer_impact.trim().length === 0) {
            logger.debug("Error in updateResComments, Required field customer_impact cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field customer_impact cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
        let url = config.opsTrackerService.recordurl;
        var args = {
            data: {
                data: {
                    "customer_impact": customer_impact,
                    "resolution_type": resolution_type,
                    "resolution_comments": comments
                }
            },
            parameters: {
                'meta_universalid': meta_unid,
                'recordtype': 'C2SiteIssue',
                'retrieve': '*',
                'retrieveformat': 'simple'
            },
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
				"IOPUSERID" : user_id

            }
        };
        restClient.put(url, args, function (data, response) {
            if (data && response.statusCode == 200) {
                if (data && data.fields) {
                    resArray.push({ result_message: data.resultmessage, result: data.fields })
                    output.update_comments = resArray
                    logger.info("Successfully updated the SQI resolution comments")
                    return res.status(200).json(output)
                }
                else {
                    resArray.push({ result_message: data.resultmessage, errors: data })
                    output.update_comments = resArray
                    logger.error("Error while updating the SQI resolution comments")
                    return res.status(response.statusCode).json(output)
                }
            }
            else {
                resArray.push({ result_message: data.resultmessage, errors: data.error })
                output.update_comments = resArray
                logger.error("Error while updating the SQI resolution comments")
                return res.status(response.statusCode).json(output)
            }
        })
    },
	updateAccessRestriction: function (req, res, next) {
        const meta_unid = req.query.unid || null
		const userid = req.query.userid || null
        let output = {}
        let resArray = new Array();
        if (_.isEmpty(meta_unid) || meta_unid == 'undefined' || meta_unid == 'null' || meta_unid.trim().length === 0) {
            logger.debug("Error in Updating Site Access Restrictions, Required field meta_universal_id cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field meta_universal_id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
       let url = `${config.opsTrackerService.recordurl}?recordtype=C2Site&retrieve=*&meta_universalid=${meta_unid}&retrieveformat=simple`;
		var args = {
            data: {'data': req.body.data} ,
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
				"iopuserid" : userid,
            }
        };
        restClient.put(url, args, function (data, response) {
            if (data && response.statusCode == 200) {
                if (data && data.fields) {
                    resArray.push({ result_message: data.resultmessage, result: data.fields })
                    output.updated_access_restriction = resArray
                    logger.info("Successfully updated the Site Access Restrictions")
                    return res.status(200).json(output)
                }
                else {
                    resArray.push({ result_message: data.resultmessage, error: data && data.error && data.error.message, code: data && data.error && data.error.code })
                    output.errors = resArray
                    logger.error("Error while updating the Site Access Restrictions")
                    return res.status(response.statusCode).json(output)
                }
            }
            else {
                resArray.push({ result_message: data.resultmessage, error: data && data.error && data.error.message, code: data && data.error && data.error.code})
                output.errors = resArray
                logger.error("Error while updating the Site Access Restrictions")
                return res.status(response.statusCode).json(output)
            }
        }, function (err) {
			logger.debug("## IOP ## => Something went wrong while updating Site Access Restrictions ");
			let err1 = new error("500", "Internal server error", "Internal server Error while updating Site Access Restrictions");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		})
    },
	passHvacInfoToOpstracker: function (req, res, next) {
        const meta_unid = req.query.unid || null
        let output = {}
        let resArray = new Array();
        if (_.isEmpty(meta_unid) || meta_unid == 'undefined' || meta_unid == 'null' || meta_unid.trim().length === 0) {
            logger.debug("Error in Passing Hvac Model, Controller type info to Opstracker, Required field meta_universal_id cannot be null/undefined");
            var err = new error("400", "Bad Request", "Required field meta_universal_id cannot be null/undefined");
            resArray.push(err);
            output.errors = resArray;
            return res.status(400).json(output);
        }
       let url = `${config.opsTrackerService.recordurl}?recordtype=C2Site&retrieve=hvac_controller_mfr,hvac_controller_model,hvac_controller_type,meta_universalid,meta_lastupdateby,meta_lastupdatedate&meta_universalid=${meta_unid}&retrieveformat=simple`;
		var args = {
            data: {'data': req.body.data} ,
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Authorization": config.app.authHeader,
                "Content-Type": "application/json",
            }
        };
        restClient.put(url, args, function (data, response) {
            if (data && response.statusCode == 200) {
                if (data && data.fields) {
                    resArray.push({ result_message: data.resultmessage, result: data.fields })
                    output.updatedData = resArray
                    logger.info("Successfully updated the Hvac Controller type, Hvac Controller Model in Opstracker")
                    return res.status(200).json(output)
                }
                else {
                    resArray.push({ result_message: data.resultmessage, error: data && data.error && data.error.message, code: data && data.error && data.error.code })
                    output.errors = resArray
                    logger.error("Error while updating the Hvac Info")
                    return res.status(response.statusCode).json(output)
                }
            }
            else {
                resArray.push({ result_message: data.resultmessage, error: data && data.error && data.error.message, code: data && data.error && data.error.code})
                output.errors = resArray
                logger.error("Error while updating the Hvac Info")
                return res.status(response.statusCode).json(output)
            }
        }, function (err) {
			logger.debug("## IOP ## => Something went wrong while updating Site Access Restrictions ");
			let err1 = new error("500", "Internal server error", "Internal server Error while updating Site Access Restrictions");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		})
	},
	passHvacInfoToFuze: function (req, res, next) {
		const meta_unid = req.query.unid || null
		let output = {}
		let resArray = new Array();
		if (_.isEmpty(meta_unid) || meta_unid == 'undefined' || meta_unid == 'null' || meta_unid.trim().length === 0) {
			logger.debug("Error in Passing Hvac Model, Controller type info to Opstracker, Required field meta_universal_id cannot be null/undefined");
			let err = new error("400", "Bad Request", "Required field meta_universal_id cannot be null/undefined");
			resArray.push(err);
			output.errors = resArray;
			return res.status(400).json(output);
		}
		let args1 = {
			headers: {
				"Accept": "application/json",
				"Content-Type": "application/json"
			}
		}
		let keysUrl = `${config.iopServiceUrl}/site/${meta_unid}/keys`;
		restClient.get(keysUrl, args1, function (data, response) {
			logger.debug(`## OpsController ## => passHvacInfoToOpstracker - keysurl - : ${keysUrl}`);
			let siteEmisId = data?.sites?.find(item => item.site_unid == meta_unid)?.site_emis_id;
			let url = `${config.iopServiceUrl}/emis/site/updateFuzeFields`;
			let args = {
				data: {
					"HVAC_CONTROLLER_MFR": "",
					"HVAC_CONTROLLER_MODEL": req.body.data.hvac_controller_model,
					"HVAC_CONTROLLER_TYPE": req.body.data.hvac_controller_type,
					"EMIS_SITE_ID": siteEmisId,
					"META_UNIVERSALID": meta_unid
				},
				parameters: {},
				headers: {
					"Accept": "application/json",
					"Authorization": config.app.authHeader,
					"Content-Type": "application/json",
				}
			};
			restClient.post(url, args, function (data, response) {
				if (data && response.statusCode == 200) {
					resArray.push(data)
					output.updatedData = resArray
					logger.info("Successfully updated the Hvac Controller type, Hvac Controller Model in Opstracker")
					return res.status(200).json(output)
				} else {
					resArray.push({ result_message: data.resultmessage, error: data?.error?.message, code: data?.error?.code })
					output.errors = resArray
					logger.error("Error while updating the Hvac Info")
					return res.status(response.statusCode).json(output)
				}
			}, function (err) {
				logger.debug("## IOP ## => Something went wrong while updating Site Access Restrictions ");
				let err1 = new error("500", "Internal server error", "Internal server Error while updating Site Access Restrictions");
				resArray.push(err1);
				output.errors = resArray;
				res.status(500).json(output);
			})
		}, function (err) {
			logger.debug("## OpsController ## => Something went wrong while while getting the emis id from /keys api");
			let err1 = new error("500", "Internal server error", "Internal server error occured while adding notes the sector lock request");
			resArray.push(err1);
			output.errors = resArray;
			res.status(500).json(output);
		});
	},
	
	syncFuelDataLevelData: function (req, res, finalCallback) {

		logger.debug(" *********************** Started Diesel Fuel CRON at : %s  ************************* ", moment(moment(new Date()).utc()).format('YYYY-MM-DD HH:mm:ss'));
		
     	let feedUrl =  "";
		if(config.migrationOpsAPIToIOP == 'Y'){
			feedUrl = `${config.iopServiceUrl}/emis/site/genfuelInfoExport`;
		}else{
			feedUrl = config.opsTrackerService.fuelDataFeedUrl;

		}
		let filePath = config.opsTrackerService.path;
		let authorization = config.app.authHeader;
		let fileName = filePath + "FUEL_DATA_" + moment(moment(new Date()).utc()).format('YYYYMMDDHHmmss') + ".csv";

		logger.info("File path is :%s ", fileName);
		let command = " curl -o " + fileName + " -H \"Connection: close\" -H \"Authorization: " + authorization + "\" \"" + feedUrl + "\"";

		logger.debug("Command to download the file is : %s ", command);
		console.log("Command to download the file is : %s ", command);
		var siteRec = [];
		let fuelRec = [];
		var resArray = [];
		let headerarr = [];
		let allsite_unids = [];
		let allSubMarkets = [];

		exec(command, (err, out, code) => {
			logger.debug("File downloaded at : %s ", moment(moment(new Date()).utc()).format('YYYY-MM-DD HH:mm:ss'));
			logger.debug("File download metrics - Error is : %s , Code is : %s ", err, code);
			logger.debug("Data parsing is in progress");
			console.log("File downloaded at : %s ", moment(moment(new Date()).utc()).format('YYYY-MM-DD HH:mm:ss'));

			let instream = fs.createReadStream(fileName);

        console.log("Started Processing the file. Please wait...");
		let outstream = new stream;
		let rl = readline.createInterface(instream, outstream);
		var lines = 0;
		var storeDirection = '';
		var prevLineChar = false;
		rl.on('line', function (line) {
			lines++;
			var arr = [];
			var entireLine = "";
			storeLine = line;
			var len = storeLine.length;
			var lastChar = storeLine[len - 1];

			//If it is the First Line
			if (lines == 1) {
				arr = line.split('\t');
			}
			else if (lastChar == '/') {       // If the line is cut of to 2-3 lines need to join the lines
				storeDirection = storeDirection + "" + line;
				prevLineChar = true;
			}
			else if (prevLineChar && lastChar == '"') {
				prevLineChar = false;
				entireLine = storeDirection + "" + line
				arr = entireLine.split('"\t"');
				storeDirection = "";
			}
			else {
				prevLineChar = false;
				arr = line.split('"\t"');
			}

			allsite_unids.push(arr[0]);

			//Skip the records if not all values are found
			if (arr.length != 47 && lines > 1) {
				// console.log("Dropping line...",lines);
			} else {
				if (lines != 1)
					allSubMarkets.push(arr[2]);

				let gens = 0;

				if (siteRec.length > 0) {
					let site_unids = []
					siteRec.forEach(e => {site_unids.push(e.SITE_UNID);})
					if (site_unids.length > 0 && site_unids.includes(arr[0])) {
					} else siteRec.push(new SitesData(arr));
				}
				else{
					siteRec.push(new SitesData(arr));
				}

				for (let g = 0; allsite_unids.length > 0 && g < allsite_unids.length; g++) {
					if (arr[0] == allsite_unids[g]) {
						gens++;
					}
				}

				if (lines == 1) {
					// Storing the column headers in array
					for (let i = 23; i < arr.length; i++) {
						headerarr.push(arr[i]);
					}
				}

				else {
					for (let i = 23; i < arr.length; i++) {
                       // Storing Fuel attribute data for each line. The fuel data starts from 23 index in line
						var fuelObj = {};
						fuelObj.SITE_NAME = arr[5];
						fuelObj.MARKET = arr[1];
						fuelObj.SUB_MARKET = arr[2];
						fuelObj.ATTRIBUTE_NAME = `Gen-${gens} ` + headerarr[i - 23];
						if (i == arr.length - 1) {
							if (arr[i]) {
								for (var r = 0; r < arr[i].length; r++) {
									arr[r] = arr[r].split('\t').join('');
								}
								fuelObj.ATTRIBUTE_VALUE = arr[r];
							}
							else {
								fuelObj.ATTRIBUTE_VALUE = '';
							}
						}
						fuelObj.ATTRIBUTE_VALUE = arr[i] ? arr[i] : '';
						fuelObj.SITE_UNID = arr[0].substring(1);
						fuelObj.GEN_META_UNID = arr[28];

						fuelRec.push(fuelObj);
					}
				}

			}
		});


		rl.on('close', async function () {

			// Remove the header data
			siteRec.shift();
			allSubMarkets = [...new Set(allSubMarkets)];

			logger.debug("End parsing the file at : %s", moment(moment(new Date()).utc()).format('YYYY-MM-DD HH:mm:ss'));
			logger.debug("Ops data records to be inserted are : %s ", siteRec.length);

			if(allSubMarkets.length == 0){
				logger.info("There is no data in the File...");
				logger.info("Diesel Fuel CRON Completed");
			}

            // Inserting into DB for each Sub Market
			for (let i = 0; i < allSubMarkets.length; i++) {
				let fuelMarket = [];
				let siteMarketRec = [];
				
                console.log("Started Processing data for Submarket : ",allSubMarkets[i]);

				for(let j=0; j < siteRec.length; j++){
					if(siteRec[j].SUB_MARKET == allSubMarkets[i]){
						siteMarketRec.push(siteRec[j]);
					}
				}
				for(let k=0; k < fuelRec.length; k++){
							if(fuelRec[k].SUB_MARKET == allSubMarkets[i])
							fuelMarket.push(fuelRec[k])
				}

	
				if(Math.floor(siteMarketRec.length / 5000) == 0){
					await afterCommit(siteMarketRec,[], allSubMarkets[i]);
				}else{
					//Sending 5000 records to Commit to DB, then push 5000 records 
					for(let j=0; j < Math.floor(siteMarketRec.length/5000); j++){
						let lastIndex = 5000*(j+1);
						await afterCommit(siteMarketRec.slice(j*5000, 5000*(j+1)), [], allSubMarkets[i]);
						if(j == Math.floor(siteMarketRec.length/5000)-1){
							await afterCommit([], siteMarketRec.slice(lastIndex, siteMarketRec.length), allSubMarkets[i]);
						}
					}
				}
				if(Math.floor(fuelMarket.length / 5000) == 0){
					await afterCommit([],fuelMarket, allSubMarkets[i]);
				}else{
					//Sending 5000 records to Commit to DB, then push 5000 records 
					for(let f=0; f < Math.floor(fuelMarket.length/5000); f++){
						let lastIndex = 5000*(f+1);
						await afterCommit([], fuelMarket.slice(f*5000, 5000*(f+1)), allSubMarkets[i]);
						if(f == Math.floor(fuelMarket.length/5000)-1){
							await afterCommit([], fuelMarket.slice(lastIndex, fuelMarket.length), allSubMarkets[i]);
						}
					}
				}
				
				console.log("Syncing Completed for Submarket ",allSubMarkets[i]);

				if(i == allSubMarkets.length-1){
					console.log("Syncing Process Completed for all Submarkets");
					logger.info("CRON SUCCESS : Completed Syncing Process Successfully");
				}

			}
			

			async function afterCommit(siteMarketRec, fuelMarket, submarket) {
				try {
					return await new Promise((resolve, reject) => {
						let [SITE_UNID, SITE_ID, SITE_NAME, MDG_ID, SWITCH, GEN_STATUS, SITE_STATUS, GEN_REMAINING_HOURS, LONGITUDE_DECIMAL, LATITUDE_DECIMAL, ZIP, ADDRESS, FUZE_GAS_DIESEL_RESTR, DIRECTION, GEN_PORTABLE_COMPATIBLE, GEN_PORTABLE_PLUG, GEN_PORTABLE_PLUG_DESC, GEN_PORTABLE_PLUG_TYPE, MARKET, SUB_MARKET, USER_ID, VENDOR_ID, EMIS_HAS_GENERATOR, DIESEL_RESTRICTED] = [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []];

						let [SITE_UNID_FUEL, GEN_META_UNID, ATTRIBUTE_NAME, ATTRIBUTE_VALUE, SUBMARKET_FUEL] = [[], [], [], [], []];

						for(let i=0; i < siteMarketRec.length; i++) {
							SITE_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].SITE_UNID] : SITE_UNID.val.concat(siteMarketRec[i].SITE_UNID) };
							SITE_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].SITE_ID] : SITE_ID.val.concat(siteMarketRec[i].SITE_ID) };
							SITE_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].SITE_NAME] : SITE_NAME.val.concat(siteMarketRec[i].SITE_NAME) };
							MDG_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].MDG_ID] : MDG_ID.val.concat(siteMarketRec[i].MDG_ID) };
							LATITUDE_DECIMAL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].LATITUDE_DECIMAL] : LATITUDE_DECIMAL.val.concat(siteMarketRec[i].LATITUDE_DECIMAL) };
							SITE_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].SITE_STATUS] : SITE_STATUS.val.concat(siteMarketRec[i].SITE_STATUS) };
							LONGITUDE_DECIMAL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].LONGITUDE_DECIMAL] : LONGITUDE_DECIMAL.val.concat(siteMarketRec[i].LONGITUDE_DECIMAL) };
							DIRECTION = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].DIRECTION] : DIRECTION.val.concat(siteMarketRec[i].DIRECTION) };
							GEN_STATUS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].GEN_STATUS] : GEN_STATUS.val.concat(siteMarketRec[i].GEN_STATUS) };
							GEN_REMAINING_HOURS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].GEN_REMAINING_HOURS] : GEN_REMAINING_HOURS.val.concat(siteMarketRec[i].GEN_REMAINING_HOURS) };
							ZIP = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].ZIP] : ZIP.val.concat(siteMarketRec[i].ZIP) };
							ADDRESS = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].ADDRESS] : ADDRESS.val.concat(siteMarketRec[i].ADDRESS) };
							GEN_PORTABLE_COMPATIBLE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].GEN_PORTABLE_COMPATIBLE] : GEN_PORTABLE_COMPATIBLE.val.concat(siteMarketRec[i].GEN_PORTABLE_COMPATIBLE) };
							GEN_PORTABLE_PLUG = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].GEN_PORTABLE_PLUG] : GEN_PORTABLE_PLUG.val.concat(siteMarketRec[i].GEN_PORTABLE_PLUG) };
							GEN_PORTABLE_PLUG_DESC = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].GEN_PORTABLE_PLUG_DESC] : GEN_PORTABLE_PLUG_DESC.val.concat(siteMarketRec[i].GEN_PORTABLE_PLUG_DESC) };
							SWITCH = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].SWITCH] : SWITCH.val.concat(siteMarketRec[i].SWITCH) };
							GEN_PORTABLE_PLUG_TYPE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].GEN_PORTABLE_PLUG_TYPE] : GEN_PORTABLE_PLUG_TYPE.val.concat(siteMarketRec[i].GEN_PORTABLE_PLUG_TYPE) };
							EMIS_HAS_GENERATOR = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].EMIS_HAS_GENERATOR] : EMIS_HAS_GENERATOR.val.concat(siteMarketRec[i].EMIS_HAS_GENERATOR) };
							FUZE_GAS_DIESEL_RESTR = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].FUZE_GAS_DIESEL_RESTR] : FUZE_GAS_DIESEL_RESTR.val.concat(siteMarketRec[i].FUZE_GAS_DIESEL_RESTR) };
							DIESEL_RESTRICTED = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].DIESEL_RESTRICTED] : DIESEL_RESTRICTED.val.concat(siteMarketRec[i].DIESEL_RESTRICTED) };
							USER_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].USER_ID] : USER_ID.val.concat(siteMarketRec[i].USER_ID) };
							VENDOR_ID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].VENDOR_ID] : VENDOR_ID.val.concat(siteMarketRec[i].VENDOR_ID) };
							SUB_MARKET = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].SUB_MARKET] : SUB_MARKET.val.concat(siteMarketRec[i].SUB_MARKET) };
							MARKET = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [siteMarketRec[i].MARKET] : MARKET.val.concat(siteMarketRec[i].MARKET) };
						}


						for(let i=0; i < fuelMarket.length; i++) {
							GEN_META_UNID = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [fuelMarket[i].GEN_META_UNID] : GEN_META_UNID.val.concat(fuelMarket[i].GEN_META_UNID) };
							SITE_UNID_FUEL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [fuelMarket[i].SITE_UNID] : SITE_UNID_FUEL.val.concat(fuelMarket[i].SITE_UNID) };
							ATTRIBUTE_NAME = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [fuelMarket[i].ATTRIBUTE_NAME] : ATTRIBUTE_NAME.val.concat(fuelMarket[i].ATTRIBUTE_NAME) };
							ATTRIBUTE_VALUE = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [fuelMarket[i].ATTRIBUTE_VALUE] : ATTRIBUTE_VALUE.val.concat(fuelMarket[i].ATTRIBUTE_VALUE) };
                            SUBMARKET_FUEL = { type: oracledb.STRING, dir: oracledb.BIND_IN, val: i == 0 ? [fuelMarket[i].SUB_MARKET] : SUBMARKET_FUEL.val.concat(fuelMarket[i].SUB_MARKET) };
						}


						let query = queryFactory.fetchQuery('syncFuelLevelData');

						let params = {
							SITE_UNID, SITE_ID, SITE_NAME, MDG_ID, SWITCH, GEN_STATUS, SITE_STATUS, GEN_REMAINING_HOURS, LONGITUDE_DECIMAL,
							LATITUDE_DECIMAL, ZIP, ADDRESS, FUZE_GAS_DIESEL_RESTR, DIRECTION, GEN_PORTABLE_COMPATIBLE, GEN_PORTABLE_PLUG,
							GEN_PORTABLE_PLUG_DESC, GEN_PORTABLE_PLUG_TYPE, MARKET, SUB_MARKET, USER_ID, VENDOR_ID, EMIS_HAS_GENERATOR, DIESEL_RESTRICTED,
							SITE_UNID_FUEL, GEN_META_UNID, ATTRIBUTE_NAME,
							ATTRIBUTE_VALUE,
							SUBMARKET_FUEL,
							SITE_DATA_ITEMCOUNT: SITE_ID && SITE_ID.val && SITE_ID.val.length ? SITE_ID.val.length : 0,
							EQUIPMENT_ATTR_DATA_ITEMCOUNT: ATTRIBUTE_VALUE && ATTRIBUTE_VALUE.val && ATTRIBUTE_VALUE.val.length ? ATTRIBUTE_VALUE.val.length : 0,
							RESULT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING }
						};
						output = {};
						
						oraUtil.execute(query, params, function (err, result, outbinds, rowsAffected) {
							if (err) {
								let errorList = (err + '').split('\n');
								err = new error("400", "Something went wrong while syncing sites data.Please check the data.", errorList.join('. '));
								logger.debug("Error in syncing sites data: " + err);
								logger.info("Error syncing the data fro Submarket : ",submarket);
								resArray.push(err);
								output.errors = resArray;
								reject(err);
							}
							else {
								logger.info("Successfully completed syncing the sites", result);
								let success = "Syncing Completed for Submarket : " + submarket;
								resolve(success);

							}
						}, { rollbackNeeded: true, autoCommit: true, maxRows: 300000 });

					});
				} catch (err_1) {
					console.log("Error....", err_1);
				}
			}

		});
		});
	},

};
