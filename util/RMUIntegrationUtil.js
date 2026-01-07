function buildRequestBody(input) {
    const reg = input.hpovDeviceRegistration;
    return {
        "HPOV_Device_Add": {
            "RequestCategory": reg.requestCategory,
            "RequestApplication": reg.requestApplication,
            "RequesterName": reg.requesterName,
            "RequesterPhone": reg.requesterPhone,
            "RequestorEmail": reg.requestorEmail,
            "RequestorType": reg.requestorType,
            "RequestorPriority": reg.requestorPriority,
            "SourceSystem": reg.sourceSystem,
            "Comments": reg.comments,
            "HPOV_Devices": reg.hpovDevices.map(device => ({
                "DeviceId": device.deviceId,
                "IPAddress": device.ipAddress,
                "Area": device.area,
                "Market": device.market
            }))
        }
    };
}

module.exports = {
    buildRequestBody
};
