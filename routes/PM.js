var express = require('express');
var router = express.Router();

var IOPController = require('../controller/IOPController');
var VendorPMController = require('../controller/VendorPMController');
var GO95Controller = require('../controller/GO95Controller');
var OpsTrackerController = require('../controller/OpsTrackerController');
var CommonController = require('../controller/CommonController');
var TowerInspectionController = require('../controller/TowerInspection');
var NestEvaluationController = require('../controller/NestEvaluation');
var cronController = require('../controller/cron');
var PDFGenerator = require('../controller/PDFGenerate')

const controller = {
    ...IOPController, ...VendorPMController, ...OpsTrackerController,
    ...CommonController, ...cronController, ...GO95Controller, ...TowerInspectionController,
    ...NestEvaluationController, ...PDFGenerator
}

router.get('/getMarketsandSubMarketsList', function (req, res, next) {
    controller.getMarketsandSubMarketsList(req, res, next);
});
router.get('/bulkresubmit', function (req, res, next) {
    controller.bulkresubmit(req, res, next);
});
router.get('/getPMListDropDownData', function (req, res, next) {
    controller.getPMListDropDownData(req, res, next);
});

router.get('/getExpenseProjIdData', function (req, res, next) {
    controller.getExpenseProjIdData(req, res, next);
});

router.get('/getSiteOrSwitchList', function (req, res, next) {
    controller.getSiteOrSwitchList(req, res, next);
});

router.post('/createPMList/:poReferenceName', function (req, res, next) {
    controller.createPMListByPORefNumber(req, res, next);
});
router.post('/createFuzePo',function(req,res,next){
    controller.createFuzePo(req, res, next);
})
router.post('/createS4PO',function(req,res,next){
    controller.createS4PO(req, res, next);
})

router.post('/deletePMList/:pmListId', function (req, res, next) {
    controller.deletePMList(req, res, next);
});

router.get('/getPMLists', function (req, res, next) {
    controller.getPMLists(req, res, next);
});

router.get('/getAllCommonFiles', function (req, res, next) {
    controller.getAllCommonFiles(req, res, next);
});

router.get('/getActivityLogs', function (req, res, next) {
    controller.getActivityLogs(req, res, next);
});

router.get('/getPMListItems', function (req, res, next) {
    controller.getPMListItems(req, res, next);
});

router.get('/getPMListsForVP', function (req, res, next) {
    controller.getPMListsForVP(req, res, next);
});
router.get('/get5gProjects/:projectid', function (req, res, next) {
    controller.get5gProjects(req, res, next);
});
router.post('/site5gProject', function (req, res, next) {
    controller.site5gProject(req, res,next);
});

router.get('/autoPdfGenerators', function (req, res, next) {
    controller.autoPdfGenerators(req, res, next);
});
router.get('/autoPdfGenerator', function (req, res, next) {
    controller.autoPdfGenerator(req, res, next);
});
router.get('/generateData', function (req, res, next) {
    controller.generateData(req, res, next);
});
router.get('/getDangerousSites/:siteUnid', function (req, res, next) {
    controller.getSiteHazards(req, res, next);
})
router.get('/siteDetailsInfo/:siteUnid', function (req, res, next) {
    controller.getRoofTop(req, res, next);
})
router.get('/getPmListDetailsForVendorId', function (req, res, next) {
    controller.getPmListDetailsForVendorId(req, res, next);
});

router.get('/getPMListItemsForVP', function (req, res, next) {
    controller.getPMListItemsForVP(req, res, next);
});

router.get('/getPMListItemsForVPSearch', function (req, res, next) {
    controller.getPMListItemsForVPSearch(req, res, next);
});

router.post('/bulkUpdateVendorData', function (req, res, next) {
    controller.bulkUpdateVendorData(req, res, next);
});

router.get('/getPMTypeTemplateAttributes', function (req, res, next) {
    controller.getPMTypeTemplateAttributes(req, res, next);
});

router.get('/getPMInspectionAttributes', function (req, res, next) {
    controller.getPMInspectionAttributes(req, res, next);
});

router.post('/inserPMTypeAttributesValues', function (req, res, next) {
    controller.inserPMTypeAttributesValues(req, res, next);
});

router.post('/updateSiteInfoData', function (req, res, next) {
    controller.updateSiteInfoData(req, res, next);
});

router.post('/uploadAttachment', function (req, res, next) {
    controller.uploadAttachment(req, res, next);
});

router.get('/getAttachments', function (req, res, next) {
    controller.getAttachments(req, res, next);
});

router.get('/getActiveSites', function (req, res, next) {
    controller.getActiveSites(req, res, next);
});

router.get('/validatePMPin', function (req, res, next) {
    controller.validatePMPin(req, res, next);
});

router.post('/updatePONUM', function (req, res, next) {
    controller.updatePOforPM(req, res, next);
});

router.get('/getCompletedItemsAttributesData', function (req, res, next) {
    controller.getCompletedItemsAttributesData(req, res, next);
});

router.get('/syncSitesData', function (req, res, next) {
    controller.syncSitesData(req, res, next);
});
router.get('/resyncHvacSitesData', function (req, res, next) {
    controller.resyncHvacSitesData(req, res, next);
});
router.post('/startEmailScheduler', function (req, res, next) {
    controller.startEmailScheduler(req, res, next);
});
router.post('/startProjectDelScheduler', function (req, res, next) {
    controller.startProjectDetailScheduler(req, res, next)
})
router.post('/stopProjectDelScheduler', function (req, res, next) {
    controller.stopProjectDetailScheduler(req, res, next)
})
router.post('/startPdfScheduler', function (req, res, next) {
    controller.startPdfGenerateScheduler(req, res, next)
})
router.post('/stopPdfScheduler', function (req, res, next) {
    controller.stopPdfGenerateScheduler(req, res, next);
});

router.post('/stopEmailScheduler', function (req, res, next) {
    controller.stopEmailScheduler(req, res, next);
});


router.get('/sendEmailsManually', function (req, res, next) {
    controller.sendEmailsManually(req, res, next);
});

router.get('/getCronStatus', function (req, res, next) {
    controller.getCronStatus(req, res, next);
})

router.post('/startPollScheduler', function (req, res, next) {
    controller.startPollScheduler(req, res, next);
});

router.post('/stopPollScheduler', function (req, res, next) {
    controller.stopPollScheduler(req, res, next);
});

router.get('/getTodaysPOPollData', function (req, res, next) {
    controller.getTodaysPOPollData(req, res, next);
});

router.get('/getDiscrepancyReport', function (req, res, next) {
    controller.getTodaysPOPollData(req, res, next, 'true', 'true');
});

router.post('/startWeeklyPollScheduler', function (req, res, next) {
    controller.startWeeklyPollScheduler(req, res, next);
});

router.post('/stopWeeklyPollScheduler', function (req, res, next) {
    controller.stopWeeklyPollScheduler(req, res, next);
});

router.post('/startVendorEmailScheduler', function (req, res, next) {
    controller.startVendorEmailScheduler(req, res, next);
});

router.post('/stopVendorEmailScheduler', function (req, res, next) {
    controller.stopVendorEmailScheduler(req, res, next);
});

router.get('/sendDeviationsEmailToVendors', function (req, res, next) {
    controller.sendDeviationsEmailToVendors(req, res, next);
});

router.get('/sendEmailToVendors', function (req, res, next) {
    controller.sendEmailToVendors(req, res, next);
});

router.get('/sendEmailToMgrs', function (req, res, next) {
    controller.sendEmailToMgrs(req, res, next);
});
router.get('/sendCompletedEmailToBuyersMgrs', function (req, res, next) {
    controller.sendCompletedEmailToBuyersMgrs(req, res, next);
});

router.get('/changeCronSchedulerTimings', function (req, res, next) {
    controller.changeCronSchedulerTimings(req, res, next);
});

router.get('/getSyncedSitesInfo', function (req, res, next) {
    controller.getSyncedSitesInfo(req, res, next);
});

router.get('/getSwitchContactDatabyUNID', function (req, res, next) {
    controller.getSwitchContactDatabyUNID(req, res, next);
});

router.post('/getPmlistAndItemsFromPS', function (req, res, next) {
    controller.getPmlistAndItemsFromPS(req, res, next);
});

router.get('/getPMListIncludedSitesStatusCount', function (req, res, next) {
    controller.getPMListIncludedSitesStatusCount(req, res, next);
});

router.get('/getAssociatedSitesToAddNewSites', function (req, res, next) {
    controller.getAssociatedSitesToAddNewSites(req, res, next);
});

router.get('/getPMListItemsForPendingWorkOrderSites', function (req, res, next) {
    controller.getPMListItemsForPendingWorkOrderSites(req, res, next);
});

router.post('/startPOLoaderScheduler', function (req, res, next) {
    controller.startPOLoaderScheduler(req, res, next);
});

router.post('/stopPOLoaderScheduler', function (req, res, next) {
    controller.stopPOLoaderScheduler(req, res, next);
});

router.post('/addOrMoveSites', function (req, res, next) {
    controller.addOrMoveSites(req, res, next);
});

router.post('/pmTemplateDownload', function (req, res, next) {
    controller.pmTemplateDownload(req, res, next);
});

router.get('/getExistingPMlistItemsToCreatePMlist', function (req, res, next) {
    controller.getExistingPMlistItemsToCreatePMlist(req, res, next);
});

router.get('/getPMlistItemsToUpdateVP', function (req, res, next) {
    controller.getPMlistItemsToUpdateVP(req, res, next);
});

router.get('/getAttributesDataForGO95Pole', function (req, res, next) {
    controller.getAttributesDataForGO95Pole(req, res, next);
});

router.post('/insertGO95AttributesValues', function (req, res, next) {
    controller.insertGO95AttributesValues(req, res, next);
});

router.get('/getGO95PoleInspectionData', function (req, res, next) {
    controller.getGO95PoleInspectionData(req, res, next);
});

router.get('/getNotifications', function (req, res, next) {
    controller.getNotifications(req, res, next);
});

router.get('/getCountyListForSubMarket', function (req, res, next) {
    controller.getCountyListForSubMarket(req, res, next);
});

router.get('/getGO95PlannerData', function (req, res, next) {
    controller.getGO95PlannerData(req, res, next);
});

router.get('/getAttachmentsListFromOpstracker', function (req, res, next) {
    controller.getAttachmentsListFromOpstracker(req, res, next);
});

router.get('/getIssues', function (req, res, next) {
    controller.getIssues(req, res, next);
});

router.get('/downloadAttachmentFromOpstracker', function (req, res, next) {
    controller.downloadAttachmentFromOpstracker(req, res, next);
});

router.post('/attachFilesForGO95Inspection', function (req, res, next) {
    controller.attachFilesForGO95Inspection(req, res, next);
});

router.get('/getGO95AuditData', function (req, res, next) {
    controller.getGO95AuditData(req, res, next);
});

router.get('/getPMTypesRefConfigData', function (req, res, next) {
    controller.getPMTypesRefConfigData(req, res, next);
});

router.get('/getAttributesDataForTowerInspection', function (req, res, next) {
    controller.getAttributesDataForTowerInspection(req, res, next);
});

router.post('/insertorUpdateTowerAttributesValues', function (req, res, next) {
    controller.insertorUpdateTowerAttributesValues(req, res, next);
});

router.get('/getTowerPlannerData', function (req, res, next) {
    controller.getTowerPlannerData(req, res, next);
});

router.post('/generateInspectionPDF', function (req, res, next) {
    controller.generateInspectionPDF(req, res, next);
});

router.get('/switch/:switchUnid/contacts', function (req, res, next) {
    controller.getSwitchContacts(req, res, next);
});

router.get('/getQuestionaireDetails', function (req, res, next) {
    controller.getQuestionaireDetails(req, res, next);
});

router.get('/logAction', function (req,res,next) {
    controller.logAction(req, res, next);
});


router.get('/recentActivity/:user_id', function (req,res,next) {
    controller.recentActivity(req, res, next);
});


router.put('/updateQuestionnaire', function (req, res, next) {
    controller.updateQuestionnaire(req, res, next);
});

router.post('/updateQuestionnaireAttachments', function (req, res, next) {
    controller.updateQuestionnaireAttachments(req, res, next);
});

router.get('/getAttachmentContent', function (req, res, next) {
    controller.getAttachmentContent(req, res, next);
});
router.get('/getQuestionairesList', function (req, res, next) {
    controller.getQuestionairesList(req, res, next);
});
router.get('/getDisasterEvents', function (req, res, next) {
    controller.getDisasterSites(req, res, next);
});
router.get('/validatePONum', function (req, res, next) {
    controller.validatePONum(req, res, next);
});

router.get('/getVendors', function (req, res, next) {
    controller.getVendors(req, res, next);
});

router.get('/getTrainingMaterial', function (req, res, next) {
    controller.getTrainingMaterial(req, res, next);
});

router.post("/sendEmailsWithBody", function (req, res, next) {
    controller.sendEmailsWithBody(req, res, next)
})

router.get('/getFixedPriceMatrixList', function (req, res, next) {
    controller.getFixedPriceMatrixList(req, res, next);
})

router.get('/getMismatchedSiteToSyncup', function (req, res, next) {
    controller.getMismatchedSiteToSyncup(req, res, next);
})

router.get('/getExistingWorkOrder', function (req, res, next) {
    controller.getExistingWorkOrder(req, res, next);
})

router.post('/updateWorkorderQuote', function (req, res, next) {
    controller.updateWorkorderQuote(req, res, next);
})

router.post('/syncMismatchedSites', function (req, res, next) {
    controller.syncMismatchedSites(req, res, next);
})

router.post('/addUserInfo', function (req, res, next) {
    controller.addUserInfo(req, res, next);
})

router.post('/updateUserInfo', function (req, res, next) {
    controller.updateUserInfo(req, res, next);
})

router.put('/saveFavoriteSubMarket', function (req, res, next) {
    controller.saveFavoriteSubMarket(req, res, next)
})
router.get('/getUserInfo', function (req, res, next) {
    controller.getUserInfo(req, res, next);
})

router.get('/sendUserActivationInvite', function (req, res, next) {
    controller.sendUserActivationInvite(req, res, next);
})

router.get('/resetUserActivationInvite', function (req, res, next) {
    controller.resetUserActivationInvite(req, res, next);
})

router.get('/getUsersForVendor', function (req, res, next) {
    controller.getUsersForVendor(req, res, next);
})

router.get('/getConfigData', function (req, res, next) {
    controller.getConfigRefData(req, res, next);
})

router.get('/getFaultCodes', function (req, res, next) {
    controller.getFaultCodes(req, res, next);
})

router.get('/getAnteenaInformation/:siteUnid', function (req, res, next) {
    controller.getAnteenaInformationForSite(req, res, next);
})

router.get('/getSnapProjects', function (req, res, next) {
    controller.getSnapProjects(req, res, next);
})

router.get('/getMarketRefData', function (req, res, next) {
    controller.getMarketRefData(req, res, next);
})

router.get('/resendUserActivationInvite', function (req, res, next) {
    controller.resendUserActivationInvite(req, res, next);
})

router.get('/getProjectInfoByProjNum', function (req, res, next) {
    controller.getProjectInfoByProjNum(req, res, next);
})

router.get('/getProjectsInfo', function (req, res, next) {
    controller.getProjectsInfo(req, res, next);
})

router.post('/saveDeviceToEnodeB', function (req, res, next) {
    controller.saveDeviceToEnodeB(req, res, next);
})

router.post('/submitIssueReport', function (req, res, next) {
    controller.submitIssueReport(req, res, next);
})

router.post('/saveUserActivity', function (req, res, next) {
    controller.saveUserActivity(req, res, next);
})

router.get('/getExistingLinkedUsers', function (req, res, next) {
    controller.getExistingLinkedUsers(req, res, next);
})

router.post('/linkExistingVendorToNewCompany', function (req, res, next) {
    controller.linkExistingVendorToNewCompany(req, res, next);
})

router.get('/unLinkVendor', function (req, res, next) {
    controller.unLinkVendor(req, res, next);
})

router.delete('/deleteUserContact/:contactUnid/:contactId?', function (req, res, next) {
    controller.deleteUserContact(req, res, next);
})

router.get('/updateOrCreatePMlistsForMismatchedSites', function (req, res, next) {
    controller.updateOrCreatePMlistsForMismatchedSites(req, res, next);
})
router.get('/siteRangeDetails/:siteid', function (req, res, next) {
    controller.siteRangeDetails(req, res, next);
})
router.post('/healthCheckOfEnode/:siteid', function (req, res, next) {
    controller.healthCheckOfEnode(req, res, next);
})
router.get('/healthRequestDetails/:requestid', function (req, res, next) {
    controller.healthRequestDetails(req, res, next);
})
router.get('/downloadHealthCheck/:requestid', function (req, res, next) {
    controller.downloadHealthCheck(req, res, next);
})

router.post('/issoResetAccount/:issoUserId/:opstrackerId', function (req, res, next) {
    controller.issoResetAccount(req, res, next);
})
router.get('/notifymgr', function (req, res, next) {
    controller.managerNotify(req, res, next);
})
router.get('/getReceivedSitesVendor', function (req, res, next) {
    controller.getReceivedSitesList(req, res, next);
})

router.get('/getProjectDetails', function (req, res, next) {
    controller.getProjectDetails(req, res, next);
})

router.get('/getDiscrepancyDetails', function (req, res, next) {
    controller.getDiscrepancyDetails(req, res, next);
})
router.get('/getGenHvacDiscrepancy', function (req, res, next) {
    controller.getGenHvacDiscrepancy(req, res, next);
})
router.post('/updateAckDiscrepancy', function (req, res, next) {
    controller.updateAckDiscrepancy(req, res, next);
});

router.get('/pmDraftReview/user/:userId', function(req, res, next){
    controller.getPmListForDraftReview(req, res, next);
});
router.get('/validateDispatchAddress', function (req, res, next) {
    controller.validateDispatchAddress(req, res, next);
});

router.post('/loadCqData', function (req, res, next) {
    controller.loadCqDataForVdu(req, res, next);
});

router.post('/generateVduValidation', function (req, res, next) {
    controller.generateVduValidation(req, res, next);
});

router.get('/getAllMMULinkRequests', function (req, res, next) {
    controller.getAllMMULinkRequests(req, res, next);
});

router.get('/viewDownloadMMUResult', function (req, res, next) {
    controller.viewDownloadMMUResult(req, res, next);
})

router.get('/getVendorDomains', function (req, res, next){
    controller.getVendorDomains(req, res, next)
})
router.get('/getRelatedVendors', function (req, res, next) {
    controller.getRelatedVendors(req, res, next);
});
router.get('/getRelatedVendorsVP', function (req, res, next) {
    controller.getRelatedVendorsVP(req, res, next);
});
router.get('/getRelatedUsers', function (req, res, next) {
    controller.getRelatedUsers(req, res, next);
});
router.get('/getRelatedUsersVP', function (req, res, next) {
    controller.getRelatedUsersVP(req, res, next);
});
router.get('/getVendorProfile', function (req, res, next) {
    controller.getVendorProfile(req, res, next);
});
router.get('/getVendorProfileVP', function (req, res, next) {
    controller.getVendorProfileVP(req, res, next);
});
router.get('/getProjectInfoSlr', function (req, res, next){
    controller.getProjectInfoSlr(req, res, next)
})
router.get('/getCompanyInfoforVendor', function (req, res, next){
    controller.getVendorRegionsFromCompany(req, res, next)
})
router.get('/getUserInfoCompanyLinked', function (req, res, next) {
    controller.getUserInfoCompanyLinked(req, res, next);
});
router.get('/getVendorUserInfo/:userId', function (req, res, next) {
    controller.getVendorUserInfo(req, res, next);
});
router.get('/getScheduledEventsForSite', function (req, res, next){
    controller.getScheduledEventsforSite(req, res, next)
})
router.get('/getVendorInfoVendorUserDashboard', function (req, res, next){
    controller.getVendorInfoVendorUserDashboard(req, res, next)
});

router.get('/getCountVPAutomation/:vendor_id', function (req, res, next){
    controller.getCountofVPAutomationEnableDisable(req, res, next)
});

router.put('/updateAutoVpPermission', function(req, res, next){
    controller.updateAutoVpPermission(req, res, next)
})
router.get('/updateVendorCompanyRef', function (req, res, next) {
    controller.updateVendorCompanyRef(req, res, next);
});

router.post('/rescomments', function(req, res, next){
    controller.updateResComments(req, res, next);
});

router.get('/restype', function(req, res, next){
    controller.getResType(req, res, next)
});

router.put('/accessRestriction', function(req, res, next){
    controller.updateAccessRestriction(req, res, next);
});

router.put('/passHvacInfoToOpstracker', function(req, res, next){
    if (config.migrationOpsAPIToIOP == 'Y') {
        controller.passHvacInfoToFuze(req, res, next);
    } else {
        controller.passHvacInfoToOpstracker(req, res, next);
    }
});

router.get('/getHealthCheckPolling/:siteid?', function(req, res, next){
    controller.getHealthCheckPoll(req, res, next)
});

router.get('/getLockUnlockPolling', function(req, res, next){
    controller.getLockUnlockPoll(req, res, next)
});

router.get('/getAllPmListDetails', function(req, res, next){
    controller.getAllPmListDetails(req, res, next)
});
router.get('/getPmlistAndItemsFrom1ERP', function (req, res, next) {
    controller.getPmlistAndItemsFrom1ERP(req, res, next);
});
router.get('/syncFuelDataLevel', function (req, res, next) {
    controller.syncFuelDataLevelData(req, res, next);
});
router.post('/syncPO', function (req, res, next) {
    controller.syncEsaPO(req, res, next);
});

router.post('/getQueryResult', function (req, res, next) {
    controller.getQueryResult(req, res, next);
});
router.put('/updateGCPhone', function (req, res, next) {
    controller.updateGCphonenumber(req, res, next);
});
router.post('/updateInvoiceOos', function (req, res, next) {
    controller.updateInvoiceOos(req, res, next);
});
router.get('/getVendorActions', function (req, res, next) {
    controller.getVendorActions(req, res, next);
});
router.put('/updateUserStatus', function (req, res, next) {
    controller.updateUserStatus(req, res, next)
})
module.exports = router;
