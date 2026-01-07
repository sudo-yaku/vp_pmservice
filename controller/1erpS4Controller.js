var queryFactory = require('../dao/ProcedureQueryFactory');
var error = require('../model/Error');
var async = require('async');
var _ = require('lodash');
var moment = require('moment');
const oracledb1 = require('oracledb');
var createPMList = require('../model/PmList')
var XlsxPopulate = require('xlsx-populate');
var fs1 = require('file-system')
var json2xls = require('json2xls');
var fs = require('fs');
const c = require('config');
const { groupBy } = require('lodash');


module.exports = {
    sendEmails4Recieve: async function (req, res, next) {
        let con;
        logger.debug("## CRON ## - sendEmailToNotifyAdmins => converting excel data to buffer")
        // if (!req.query.email) {
        //     return res.status(400).send({ message: 'Email id required.' });
        // }
        let reqEmail = req.query.email || '';
        let pmListId = req.query.pmListId || '';
        let ccEmail = req.query.ccEmail || '';
        let isDryRunCheck = req.query.isDryRunCheck || null;
        let attachmentsData = [];
        let refData = '<br><ol>'
        const queryFac = pmListId ? `select * from s4_notifypo_view where quote_id=${pmListId}` : queryFactory.fetchQuery('gets4NotifypoView');
        let repData = {};
        let output = {};
        let responseArr = [];
        async.series([
            (callback) => {
                oraUtil.execute(queryFac, {}, function (err, result) {
                    if (err) {
                        logger.info("Error in getting all Files data: " + err);
                        err = new error("400", "Not Found", "PM File not found");
                        responseArr.push(err);
                        output.Error = responseArr;
                        res.status(400).json(output);
                    }
                    else {
                        logger.debug(`S4 Notify search successfull.`);
                        if(!result.length) {
                            return res.status(404).json({message: 'PM list not found'});
                        }
                        repData = result;
                        repData = result && result.length && result.map(v => ({
                            ...v,
                            WORK_ACCEPTED_DATE: moment().format('MM/DD/YYYY')
                        }));
                        const groupByS4Values = groupBy(repData, (d) => d.S4_PO_NUM);
                        repData = groupByS4Values;
                        if (isDryRunCheck === 'true') {
                            return res.status(200).json(groupByS4Values);
                        }
                        callback();
                    }
                });
            },
            (callback) => {
                const keys = Object.keys(repData);
                let xlsxFile = json2xls(repData);
                keys.forEach(v => {
                    const mappedData = repData[v];
                    xlsxFile = json2xls(mappedData);
                    let buff = Buffer.from(xlsxFile, 'binary');
                    let POBase64data = buff.toString('base64');
                    attachmentsData.push({
                        "fileName": `${mappedData[0].PO_REF_NAME}`,
                        "fileIn64Form": POBase64data,
                        "fileExtension": "xlsx"
                    });
                    let authHeader = config.app.authHeader;
                    let output = {};
                    let resArray = new Array();

                    var url = config.oneNotificationEmail.url;
                    const emails = config.devDistro.emails || mappedData[0].EMAIL_DISTRO;
                    let body = {
                        "body": `<p>The following ${mappedData[0].PM_TYPE} bulk PO has sites that have been approved to perform service accrual</p>
                        <table style="border:none;font-weight:bold">
                            <tr >
                                <td style="border:none;font-size:medium">***PO #:</td><td style="border:none;color:red;font-size:medium;">${mappedData[0].S4_PO_NUM}</td>
                            </tr>
                            <tr >
                                <td style="border:none;font-size:medium">***No of Sites to receive:</td><td style="border:none;color:red;font-size:medium;">${mappedData.length}</td>
                            </tr>
                            <tr>
                                <td style="border:none;font-size:medium">***PO Reference:</td><td style="border:none;color:red;font-size:medium;">${mappedData[0].PO_REF_NAME}</td>
                            </tr>
                        </table>
                        <p style="color:red;font-size:medium;"><b>*** Do not reply to this email ***</b></p>
                        <p><br><b>NOTE:</b> Please report any issue to this email distro
                            <a href="mailto:vendorPMSupport@verizon.com?subject=Bulk PO create/update issue for PM  ${mappedData[0].PO_REF_NAME}">vendorPMSupport@verizon.com</a>
                        </p>`,
                        "from": "Vendor Portal",
                        "sourceName": "Vendor portal",
                        "transactionId": "Transaction_VP_PMService",
                        "attachments": attachmentsData,
                        "recipients": [
                            emails
                        ],
                        "subject": `Bulk PO service accrual for ${mappedData[0].S4_PO_NUM}`
                    }
                    let cc = mappedData[0].MANAGER_EMAIL ? [mappedData[0].MANAGER_EMAIL ] : [] ;
                    if (mappedData[0].BUYER_EMAIL !== null && !cc.includes(mappedData[0].BUYER_EMAIL)) {
                        cc.push(mappedData[0].BUYER_EMAIL);
                    }
                    if(process.env.NODE_ENV === "production"){
                     body.cc = cc
                    }
                    
                    if (process.env.NODE_ENV !== "production") {
                        body.subject = 'NON PROD- ' + body.subject
                    }
                    var args = {
                        headers: {
                            "Accept": "application/json",
                            "Content-Type": "application/json",
                            "Authorization": config.oneNotificationEmail.token
                        },
                        data: body
                    };
                    restClient.post(url, args, function (data) {
                        let resp = JSON.stringify(data);
                        logger.info("## 1ERP ## - Email sent" + resp);
                        logger.info('1ERP PM Notification  mail sent');
                        logger.info("Service accural email sent to : " + emails + ', CC:' + body.cc)
                        // TODO capture response Object.

                        let stagingTableQuery = queryFactory.fetchQuery('updateNotifyStateFlag');
                        let successReceiveSites = mappedData.map(j => j.PM_LIST_ITEM_ID)

                        stagingTableQuery += mappedData[0].QUOTE_ID + ")";
                        stagingTableQuery += `AND PM_LIST_ITEM_ID IN(${successReceiveSites.toString()})`

                        oraUtil.execute(stagingTableQuery, {}, function (err1, result, outbinds, rowsAffected) {
                            if (err1) {
                                logger.info("## CRON ## - Error updating PMLists Staging table Notify State Flag: " + err1);
                            }
                            else {
                                logger.info("## CRON ## - Updated PMList Staging table Notify State Flag:" + mappedData[0].QUOTE_ID  + " as 'NOTFIED'");

                            }
                        }, { rollbackNeeded: true });

                        return res.status(200).json({ "data": [{ "PO_REF_NAME": `${mappedData[0].PO_REF_NAME}`, "status": "Success" }] });
                    }, function (err) {
                        logger.info("## 1ERP ## -  Something went wrong while sending status email for " + ' : ' + err);
                    });
                
                })
            }
        ])
    }
}
