var express = require('express');
var router = express.Router();
var LockUnlockController = require('../controller/LockUnlockController');
// var LockUnlockCron = require('../controller/LockUnlockCron');

const controller = {...LockUnlockController
    //, ...LockUnlockCron
}

router.get('/getLockReqDetails', function(req, res, next) {
    controller.getLockReqDetails(req, res, next);
});

router.get('/getSiteEnodeBData', function(req, res, next) {
    controller.getSiteEnodeBData(req, res, next);
});

router.get('/getAttachmentsForLockReq', function(req, res, next) {
    controller.getAttachmentsForLockReq(req, res, next);
});

router.post('/addNotesToLockRequest', function(req, res, next) {
    controller.addNotesToLockRequest(req, res, next);
});
router.post('/sectorLockComments', function(req, res, next) {
    controller.sectorLockComments(req, res, next);
});
router.post('/addAttachmentsToLockRequest', function(req, res, next) {
    controller.addAttachmentsToLockRequest(req, res, next);
});

router.get('/getLockReqNotes', function(req, res, next) {
    controller.getLockReqNotes(req, res, next);
});
router.get('/getFastHistory/:site_unid', function(req, res, next) {
    controller.getFastHistory(req, res, next);
});
router.get('/getLockData', function(req, res, next) {
    controller.getLockData(req, res, next);
});

router.get('/getLockRefData', function(req, res, next) {
    controller.getLockRefData(req, res, next);
});

router.get('/downloadAttachment', function(req, res, next) {
    controller.downloadAttachment(req, res, next);
});

router.get('/getspectrumresult/:request_id', function(req, res, next) {
    controller.getSpectrumResult(req, res, next);
});

router.get('/getSiteSectorCarriers/:siteUnid', function(req, res, next) {
    controller.getSiteSectorCarriers(req, res, next);
});

router.get('/getSpectrumReportAnalysis/:siteUnid', function(req, res, next) {
    controller.getSpectrumReportAnalysis(req, res, next);
});

router.get('/getHolidayEvents', function(req, res, next) {
    controller.getHolidayEvents(req, res, next);
});

router.get('/getOffHours', function(req, res, next) {
    controller.getOffHours(req, res, next);
});

router.post('/unLockSector', function(req, res, next) {
    controller.unLockSector(req, res, next);
});

router.post('/createSpectrumAnalyser', function(req, res, next) {
    controller.createSpectrumAnalyser(req, res, next);
});

router.get('/getSectorInfo', function(req, res, next) {
    controller.getSectorInfo(req, res, next);
});

router.get('/downloadSpectrumResult/:requestId', function(req, res, next) {
    controller.downloadSpectrumResult(req, res, next);
});

router.post('/createLockRequest', function(req, res, next) {
    controller.createLockRequest(req, res, next);
});

router.post('/notifyTextmessage', function(req, res, next) {
    controller.notifyTextmessage(req, res, next);
});
router.post('/getUserStatus', function(req, res,next) {
    controller.getUserStatus(req, res, next);
})
router.post('/:id/updateStatusofLockReq', function(req, res, next) {
    controller.updateStatusofLockReq(req, res, next);
});
router.post('/createLock', function(req, res,next) {
    controller.createLock(req, res, next);
})
router.post('/sectorUnlock', function(req, res,next) {
    controller.sectorUnlock(req, res, next);
})

router.put('/updateLockStatus', function(req, res, next){
    controller.updateLockStatus(req, res, next);
})
router.get('/getOpenOswForUser', function(req, res, next){
    controller.getOpenOswForUser(req, res, next);
})
router.get('/getOswDates', function(req, res, next) {
    controller.getOswDates(req, res, next);
})
router.put('/syncOswStatus',function(req, res, next){
    controller.syncOswStatus(req, res, next)
})
router.get('/getOSWAutoReplyMessagesByUnid/:siteUnid', function(req, res, next) {
    controller.getOSWAutoReplyMessagesByUnid(req, res, next);
});
router.post('/updateVendorTrained', function (req, res, next) {
    controller.updateVendorTrained(req, res, next)
})
router.put('/updateLockUnlockStatus', function (req, res, next) {
    controller.updateLockUnlockStatus(req, res, next)
})
router.get('/getOSWInfo', function (req, res, next) {
    controller.getOSWInfo(req, res, next)
})

module.exports = router;
