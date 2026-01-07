var Request = require("express");
const uuid = require('node-uuid');
const httpContext = require('express-http-context')

module.exports = {
    getReqControlId() {
        const reqId = httpContext.get('reqId')
        return reqId ? reqId : uuid.v1()
    },
    getReqUserId() {
        const userId = httpContext.get('userId')
        return userId ? userId : 'NA'
    }
}