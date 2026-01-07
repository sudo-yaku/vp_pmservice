var queryFactory = require('../dao/ProcedureQueryFactory');
var path = require('path');

var fonts = {
    Roboto: {
        normal: path.join(__dirname + '//fonts/Roboto-Regular.ttf'),
        bold: path.join(__dirname + '/fonts/Roboto-Medium.ttf'),
        italics: path.join(__dirname + '/fonts/Roboto-Italic.ttf'),
        bolditalics: path.join(__dirname + '/fonts/Roboto-MediumItalic.ttf'),
    }
};

var PdfPrinter = require('pdfmake');
var printer = new PdfPrinter(fonts);
var fs = require('fs');
var moment = require('moment');
const { ClientRequest } = require('http');
var createInspectionPDF = function (inspectionData, attachmentsPDFData, type, cb) {
    if (type == "TOWER") {
        try {
            generateTowerInspectionFile(inspectionData, attachmentsPDFData, cb)
        } catch (err) {
            console.log(err)
            cb(null, err)
        }
    }

    if (type == "POLE") {
        try {
            generateGO95InspectionFilelatest(inspectionData, attachmentsPDFData, cb)
        } catch (err) {
            console.log(err)
            cb(null, err)
        }
    }

    if (type == "GENERATOR") {
        try {
            genResultCloseOutPkg(inspectionData, attachmentsPDFData, cb)
        } catch (err) {
            console.log(err)
            cb(null, err)
        }
    }

    if (type == "HVAC") {
        try {
            hvacResultCloseOutPkg(inspectionData, attachmentsPDFData, cb)
        } catch (err) {
           console.log(err)
            cb(null, err)
        }
    }

    if (["LANDSCAPING", "SNOWREMOVAL", "EXTERMINATOR", "FIREEXTINGUISHER", "FIREINSPECTION", "BATTERY"].includes(type)) {
        try {
            if(type.includes("LANDSCAPING")){
            let query = queryFactory.fetchQuery('getPMCommentsFromSummary');
             oraUtil.execute(query, {id : inspectionData?.pmItemInfo?.PM_LIST_ITEM_ID}, function (err, result) {
                if (err) {
                  miscInspectionPDF(inspectionData, type,  attachmentsPDFData, "", cb)
                }
                else {
                 let comments = result[0].INSP_COMMENTS;
                 miscInspectionPDF(inspectionData, type,  attachmentsPDFData, comments, cb)
                }
            });
        }
           
        } catch (err) {
           console.log(err)
            cb(null, err)
        }
    }
}
var generateGO95InspectionFilelatest = function (data, attachmentsPDFData, cb) {

    let content = [];
    let newLineString = '\n';
    let genResultData = data && data.data && data.data.getGO95PoleInfo && data.data.getGO95PoleInfo.poleAttributeData ? data.data.getGO95PoleInfo.poleAttributeData : [];

    let mainHeading = {
        text: 'Verizon GO95 Inspection Report',
        fontSize: 14,
        bold: true,
        alignment: 'center'
    }

    if (genResultData.length > 0) {

        let referenceElement = genResultData[0]

        let PM_DATE = referenceElement.LAST_UPDATED_DATE ? moment(referenceElement.LAST_UPDATED_DATE).format('MM/DD/YYYY') : ''
        let VENDOR_TECHNAME = referenceElement.LAST_UPDATED_BY
        let PM_COMMENTS = referenceElement.INSP_COMMENTS

        let SITE_NAME = genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_NAME') && genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_NAME').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_NAME').ATTRIBUTE_VALUE : ''
        let MDGLC = genResultData.find(v => v.ATTRIBUTE_NAME == 'MDG_ID') && genResultData.find(v => v.ATTRIBUTE_NAME == 'MDG_ID').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'MDG_ID').ATTRIBUTE_VALUE : ''
        let SITE_ADDRESS = genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_ADDRESS') && genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_ADDRESS').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_ADDRESS').ATTRIBUTE_VALUE : ''
        let SITE_COUNTY = genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_COUNTY') && genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_COUNTY').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_COUNTY').ATTRIBUTE_VALUE : ''
        let SITE_STATE = genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_STATE') && genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_STATE').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'SITE_STATE').ATTRIBUTE_VALUE : ''
        let LATITUDE = genResultData.find(v => v.ATTRIBUTE_NAME == 'LATITUDE') && genResultData.find(v => v.ATTRIBUTE_NAME == 'LATITUDE').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'LATITUDE').ATTRIBUTE_VALUE : ''
        let LONGITUDE = genResultData.find(v => v.ATTRIBUTE_NAME == 'LONGITUDE') && genResultData.find(v => v.ATTRIBUTE_NAME == 'LONGITUDE').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'LONGITUDE').ATTRIBUTE_VALUE : ''
        let GO95_REMEDIATION_COMPLETED_DATE = genResultData.find(v => v.ATTRIBUTE_NAME == 'GO95_REMEDIATION_COMPLETED_DATE') && genResultData.find(v => v.ATTRIBUTE_NAME == 'GO95_REMEDIATION_COMPLETED_DATE').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'GO95_REMEDIATION_COMPLETED_DATE').ATTRIBUTE_VALUE : ''

        let GO95_REMEDIATION_DUE_DATE = genResultData.find(v => v.ATTRIBUTE_NAME == 'GO95_REMEDIATION_DUE_DATE') && genResultData.find(v => v.ATTRIBUTE_NAME == 'GO95_REMEDIATION_DUE_DATE').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'GO95_REMEDIATION_DUE_DATE').ATTRIBUTE_VALUE : ''
        let REMEDIATION_REQUIRED = genResultData.find(v => v.ATTRIBUTE_NAME == 'REMEDIATION_REQUIRED') && genResultData.find(v => v.ATTRIBUTE_NAME == 'REMEDIATION_REQUIRED').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'REMEDIATION_REQUIRED').ATTRIBUTE_VALUE : ''
        let NEXT_POLE_DETAILED_INSP = genResultData.find(v => v.ATTRIBUTE_NAME == 'NEXT_POLE_DETAILED_INSP') && genResultData.find(v => v.ATTRIBUTE_NAME == 'NEXT_POLE_DETAILED_INSP').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'NEXT_POLE_DETAILED_INSP').ATTRIBUTE_VALUE : ''
        let LAST_POLE_DETAILED_INSP = genResultData.find(v => v.ATTRIBUTE_NAME == 'LAST_POLE_DETAILED_INSP') && genResultData.find(v => v.ATTRIBUTE_NAME == 'LAST_POLE_DETAILED_INSP').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'LAST_POLE_DETAILED_INSP').ATTRIBUTE_VALUE : ''
        let NEXT_POLE_PATROL_INSP = genResultData.find(v => v.ATTRIBUTE_NAME == 'NEXT_POLE_PATROL_INSP') && genResultData.find(v => v.ATTRIBUTE_NAME == 'NEXT_POLE_PATROL_INSP').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'NEXT_POLE_PATROL_INSP').ATTRIBUTE_VALUE : ''
        let LAST_POLE_PATROL_INSP = genResultData.find(v => v.ATTRIBUTE_NAME == 'LAST_POLE_PATROL_INSP') && genResultData.find(v => v.ATTRIBUTE_NAME == 'LAST_POLE_PATROL_INSP').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'LAST_POLE_PATROL_INSP').ATTRIBUTE_VALUE : ''
        let FIRE_ZONE = genResultData.find(v => v.ATTRIBUTE_NAME == 'FIRE_ZONE') && genResultData.find(v => v.ATTRIBUTE_NAME == 'FIRE_ZONE').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'FIRE_ZONE').ATTRIBUTE_VALUE : ''
        let ROW = genResultData.find(v => v.ATTRIBUTE_NAME == 'ROW') && genResultData.find(v => v.ATTRIBUTE_NAME == 'ROW').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'ROW').ATTRIBUTE_VALUE : ''
        let POLE_HEIGHT = genResultData.find(v => v.ATTRIBUTE_NAME == 'POLE_HEIGHT') && genResultData.find(v => v.ATTRIBUTE_NAME == 'POLE_HEIGHT').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'POLE_HEIGHT').ATTRIBUTE_VALUE : ''
        let POLE_CREATED_DATE = genResultData.find(v => v.ATTRIBUTE_NAME == 'POLE_CREATED_DATE') && genResultData.find(v => v.ATTRIBUTE_NAME == 'POLE_CREATED_DATE').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'POLE_CREATED_DATE').ATTRIBUTE_VALUE : ''
        let STRUCTURE_OWNER = genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_OWNER') && genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_OWNER').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_OWNER').ATTRIBUTE_VALUE : ''
        let STRUCTURE_MATERIAL = genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_MATERIAL') && genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_MATERIAL').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_MATERIAL').ATTRIBUTE_VALUE : ''
        let STRUCTURE_TYPE = genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_TYPE') && genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_TYPE').ATTRIBUTE_VALUE ? genResultData.find(v => v.ATTRIBUTE_NAME == 'STRUCTURE_TYPE').ATTRIBUTE_VALUE : ''







        let primaryResultData = {
            table: {
                widths: ['*', '*', '*', '*'],
                heights: 20,
                body: [
                    [{ text: 'Site Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: SITE_NAME, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                    { text: 'MDGLC', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: MDGLC, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                    ],
                    [{ text: 'Site Address', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: SITE_ADDRESS, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                    { text: 'County', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: SITE_COUNTY, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                    ],
                    [
                        { text: 'State', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: SITE_STATE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'Latitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: LATITUDE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                    ],
                    [
                        { text: 'Longitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: LONGITUDE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'Inspection Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: PM_DATE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],

                    [
                        { text: 'Structure Type', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: STRUCTURE_TYPE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'Structure Material', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: STRUCTURE_MATERIAL, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],
                    [
                        { text: 'Structure Owner', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: STRUCTURE_OWNER, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'Pole Created Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: POLE_CREATED_DATE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],
                    [
                        { text: 'Pole Height', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: POLE_HEIGHT, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'Row', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: ROW, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],
                    [
                        { text: 'Fire Zone', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: FIRE_ZONE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'Last Pole Patrol Inspection Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: LAST_POLE_PATROL_INSP, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],
                    [
                        { text: 'Next Pole Patrol Inspection Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: NEXT_POLE_PATROL_INSP, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'Last Pole Detailed Inspection Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: LAST_POLE_DETAILED_INSP, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],
                    [
                        { text: 'Next Pole Detailed Inspection Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: NEXT_POLE_DETAILED_INSP, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'Remediation Required', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: REMEDIATION_REQUIRED, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],
                    [
                        { text: 'GO95 Remediation Due Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: GO95_REMEDIATION_DUE_DATE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                        { text: 'GO95 Remediation Completed Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: GO95_REMEDIATION_COMPLETED_DATE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],


                    [{ text: 'Vendor Tech Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: VENDOR_TECHNAME, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' },
                    { text: 'PM Comments', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: PM_COMMENTS, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' }
                    ],

                ]
            }
        }



        let images = [];
        let imagesHeading = {
            text: 'Photos',
            fontSize: 14,
            bold: true,
            decoration: 'underline',
            alignment: 'center'
        }
        content.push(mainHeading);
        content.push(newLineString);
        content.push(primaryResultData);
        content.push(newLineString);

        if (images.length) {
            content.push(imagesHeading);
            content.push(...images);
        }
        var docDefinition = {
            content
        };
        console.log('docDefinition', docDefinition)
        var pdfDoc = printer.createPdfKitDocument(docDefinition);
        let date = referenceElement.INSP_COMPLETED_DATE ?
            moment(referenceElement.INSP_COMPLETED_DATE
                .split('T')[0], 'YYYY-MM-DD').format('MM/DD/YYYY') : ''
        let chunks = [];
        let siteName = SITE_NAME.replace(/[^a-zA-Z0-9]/g, '_')
        let fileName = `GO95InspReport` + "-" + `${siteName}` + "-" + `${PM_DATE ? PM_DATE.split('/').join("_") : ''}`
        console.log('fileName', fileName)
        pdfDoc.on('data', function (chunk) {
            chunks.push(chunk);
        });
        pdfDoc.on('end', function () {
            result = Buffer.concat(chunks);
            let pdfBase64 = 'data:application/pdf;base64,' + result.toString('base64');
            let files = [{
                "name": fileName,
                "description": "GO95 Inspection PDF file created on " + new Date().toDateString(),
                "size": Buffer.byteLength(result),
                "data": pdfBase64
            }]
            logger.info('PDF documnet created successfully : ')
            cb(files);
        });
        pdfDoc.end();
    }
}
var genResultCloseOutPkg = function (data, attachmentsPDFData, cb) {
    let content = [];
    let newLineString = '\n';
    let genResultData = data;
    let mainHeading = {
        text: 'Verizon Generator Preventive Maintenance Report',
        fontSize: 14,
        bold: true,
        alignment: 'center'
    }
    let pmResultHeading = {
        text: 'PM Result',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }
    var PM_DATE = genResultData.attributeData.find(v => v.PM_TMPLT_ATTR_NAME == 'PM_DATE')
    let VENDOR_TECHNAME = genResultData.attributeData.find(v => v.PM_TMPLT_ATTR_NAME == 'VENDORTECHNAME')
    let PM_COMMENTS = genResultData.attributeData.find(v => v.PM_TMPLT_ATTR_NAME == 'Comments')
    let MDG_ID = genResultData && genResultData.sitesInfo && genResultData.sitesInfo[0]['mdg_id'] || null;

    let excludesKeys = ['PM_DATE', 'VENDORTECHNAME', 'COMMENTS', 'GENREADINGUNID']
    let primaryResultData = {
        table: {
            widths: ['*', '*', '*', '*'],
            heights: 20,
            body: [
                [{ text: 'Site Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.pmItemInfo.PM_LOCATION_NAME, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'MDGLC', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: MDG_ID, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'Site Address', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.sitesInfo[0]['address'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'City', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.sitesInfo[0]['city'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'County', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.sitesInfo[0]['county'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'State', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.sitesInfo[0]['st'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'Latitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.sitesInfo[0]['latitude_decimal'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Longitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.sitesInfo[0]['longitude_decimal'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PM Company', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.pmListData.VENDOR_NAME, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PO Number', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.pmListData.PO_NUM, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PO Line', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.pmItemInfo.LINE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PO Schedule', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: genResultData.pmItemInfo.SCHEDULE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PM Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: PM_DATE.PM_TMPLT_ATTR_NEW_VALUE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PM Tech Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: VENDOR_TECHNAME.PM_TMPLT_ATTR_NEW_VALUE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PM Comments', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: PM_COMMENTS.PM_TMPLT_ATTR_NEW_VALUE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: '', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

            ]
        }
    }

    let pmResult = {
        fontSize: 10,
        table: {
            widths: ['*', '*', '*'],
            heights: 20,
            headerRows: 1,
            body: [
                [{ text: 'Attribute Data', bold: true, fillColor: '#c0c0c0', },
                { text: 'System Record', bold: true, fillColor: '#c0c0c0', },
                { text: 'PM Records', bold: true, fillColor: '#c0c0c0', }
                ],

                ...pmResultAttributeData(genResultData.attributeData)

            ]
        }
    }
    function pmResultAttributeData(attributeData) {
        let data = [];
        for (var i = 0; i < attributeData.length; i++) {
            if (!(excludesKeys.includes(attributeData[i].PM_TMPLT_ATTR_NAME.toUpperCase()))) {
                data.push([
                    { text: attributeData[i].PM_TMPLT_ATTR_NAME, bold: true, fillColor: '#c0c0c0', },
                    {
                        text: attributeData[i].PM_TMPLT_ATTR_OLD_VALUE, bold: true,
                        fillColor: (attributeData[i].PM_TMPLT_ATTR_OLD_VALUE && (attributeData[i].PM_TMPLT_ATTR_OLD_VALUE != attributeData[i].PM_TMPLT_ATTR_NEW_VALUE)) ? '#eb596e' : null,
                    },
                    {
                        text: attributeData[i].PM_TMPLT_ATTR_NEW_VALUE, bold: true,
                        fillColor: (attributeData[i].PM_TMPLT_ATTR_OLD_VALUE && (attributeData[i].PM_TMPLT_ATTR_OLD_VALUE != attributeData[i].PM_TMPLT_ATTR_NEW_VALUE)) ? '#eb596e' : null,
                    }])
            }
        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }
    let images = attachmentsPDFData;
    let imagesHeading = {
        text: 'Photos',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }
    content.push(mainHeading);
    content.push(newLineString);
    content.push(primaryResultData);
    content.push(newLineString);
    content.push(pmResultHeading);
    content.push(newLineString);
    content.push(pmResult);
    content.push(newLineString);
    if (images.length) {
        content.push(imagesHeading);
        content.push(...images);
    }
    var docDefinition = {
        content
    };
    var pdfDoc = printer.createPdfKitDocument(docDefinition);
    let date = genResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE ?
        moment(genResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE
            .split('T')[0], 'YYYY-MM-DD').format('MM/DD/YYYY') : ''
    let chunks = [];
    let siteName = genResultData.pmItemInfo.PM_LOCATION_NAME.replace(/[^a-zA-Z0-9]/g, '_')
    let MDG = genResultData && genResultData.sitesInfo && genResultData.sitesInfo[0]['mdg_id'] || null;
    let fileName = '';
    if(genResultData && genResultData.erpFlag == "Y"){
     fileName = `GeneratorPMReport` + "-" + `${siteName}` + "-" + `${PM_DATE.PM_TMPLT_ATTR_NEW_VALUE ? PM_DATE.PM_TMPLT_ATTR_NEW_VALUE : ''}` + "-" + `${MDG ?  MDG : ''}`
    }else{
        fileName = `GeneratorPMReport` + "-" + `${siteName}` + "-" + `${PM_DATE.PM_TMPLT_ATTR_NEW_VALUE ? PM_DATE.PM_TMPLT_ATTR_NEW_VALUE : ''}`;
    }
    console.log('fileName', fileName)
    pdfDoc.on('data', function (chunk) {
        chunks.push(chunk);
    });
    pdfDoc.on('end', function () {
        result = Buffer.concat(chunks);
        let pdfBase64 = 'data:application/pdf;base64,' + result.toString('base64');
        let files = [{
            "name": fileName,
            "description": "Generator PM PDF file created on " + new Date().toDateString(),
            "size": Buffer.byteLength(result),
            "data": pdfBase64
        }]
        logger.info('PDF documnet created successfully : ')
        cb(files);
    });
    pdfDoc.end();
}

var generateGO95InspectionFile = function (data, attachmentsPDFData, cb) {
    let content = [];
    let newLineString = '\n';
    let go95InspData = data;
    let deviaitonListMapper = {};
    let remediationList = go95InspData.output.poleAttributeData.filter(i => (i['DEVIATION_OWNBYVZ'] == 'Y' && i['REMEDIATION_STATUS'] == 'VENDOR REVIEW'))

    function go95DeviationSummaryTableGenerator(deviations) {
        let data = [];
        for (var i = 0; i < deviations.length; i++) {
            deviaitonListMapper[deviations[i].deviation.toLowerCase()] = deviations[i].deviation_owners;
            data.push([deviations[i].deviation, deviations[i].remediation_level, deviations[i].deviation_owners], )
        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }

    function inspectionchecklistTableGenerator(deviations) {
        let data = [];
        for (var i = 0; i < deviations.length; i++) {
            let isMatched = (deviations[i]['DEVIATION_LABEL'].toLowerCase()) in deviaitonListMapper ? true : false;
            let deviationFound = isMatched ? 'Yes' : '-';
            let deviationOwners = isMatched ? deviaitonListMapper[deviations[i]['DEVIATION_LABEL'].toLowerCase()] : '-'
            data.push([deviations[i]['DEVIATION_LABEL'], deviations[i]['REMEDIATION_LEVEL'], deviations[i]['INSP_GROUP'], deviationFound, deviationOwners], )
        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }

    function remediationSummaryTableGenerator(deviations) {
        let data = [];
        for (var i = 0; i < deviations.length; i++) {
            data.push([deviations[i]['DEVIATION_NAME'], deviations[i]['REMEDIATION_LEVEL'], deviations[i]['LAST_UPDATED_BY_1'],
            deviations[i]['LAST_UPDATED_DATE_1'] ? moment(deviations[i]['LAST_UPDATED_DATE_1'].split('T')[0], 'YYYY-MM-DD').format('MM/DD/YYYY') : '',
            deviations[i]['REMEDIATION_COMMENTS']], )
        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }

    let heading = {
        text: 'Verizon Pole Inspection Form',
        style: 'main-heading',
        fontSize: 16,
        bold: true,
        alignment: 'center'
    };

    let hrLine = {
        table: {
            widths: ['*',],
            body: [
                [{
                    border: [false, true, false, false],
                    text: ''
                }],
            ]
        }
    };

    let go95InspectionandSiteInfo = {
        table: {
            widths: ['*', '*', '*', '*'],
            heights: 20,
            body: [
                [{ text: 'Pole NO', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleData[0]['POLE_NUMBER'], fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                { text: 'Pole Type:', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleData[0]['EQUIPMENT_INFO'].length ? go95InspData.output.poleData[0]['EQUIPMENT_INFO'][0]['pole_type'] : '', fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Site Name', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleData[0]['SITE_NAME'], fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                { text: '', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Pole Address', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleData[0]['SITE_ADDRESS'], fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                { text: '', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'City', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleData[0]['SITE_CITY'], fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                { text: 'County', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleData[0]['SITE_COUNTY'], fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'State', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleData[0]['SITE_STATE'], fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                { text: '', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Lat/Long', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                {
                    text: go95InspData.output.poleData[0]['SITE_LATITUDE'] + '/' + go95InspData.output.poleData[0]['SITE_LONGITITUDE'],
                    fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left'
                },
                { text: '', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Inspection Company', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData && go95InspData.siteInfo && go95InspData.siteInfo.vendorName ? go95InspData.siteInfo.vendorName : '', fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                { text: 'PO #', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData && go95InspData.siteInfo && go95InspData.siteInfo.poId ? go95InspData.siteInfo.poId : '', fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Inspection type', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleAttributeDataFromOpstracker.inspection_type, fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                { text: '', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Inspectior Name', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleAttributeDataFromOpstracker.inspection_tech_name, fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                { text: 'Inspection Date', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: moment(go95InspData.output.poleAttributeDataFromOpstracker.inspection_date.split(' ')[0], 'YYYY-MM-DD').format('MM/DD/YYYY'), fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Inspection Comments', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: go95InspData.output.poleAttributeData[0]['INSP_COMMENTS'], fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                // belwo two lines are for empty column to make the no of columns(2) uniform
                { text: '', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                ],

            ],

        },
    }

    let go95DeviationSummaryHeading = {
        text: 'Deviation Summary',
        fontSize: 14,
        bold: true,
    }

    let go95DeviationSummaryTable = {
        fontSize: 10,
        table: {
            widths: ['*', '*', '*'],
            heights: 20,
            headerRows: 1,
            body: [
                [{ text: 'Deviation', bold: true, fillColor: '#c0c0c0', },
                { text: 'Level', bold: true, fillColor: '#c0c0c0', },
                { text: 'Owners', bold: true, fillColor: '#c0c0c0', }
                ],

                ...go95DeviationSummaryTableGenerator(go95InspData.output.poleAttributeDataFromOpstracker.cfd_deviations)

            ]
        }
    }

    let inspectionChecklistHeading = {
        text: 'Inspection Checklist',
        fontSize: 14,
        bold: true,
    }

    let inspectionChecklistTable = {
        fontSize: 10,
        table: {
            widths: ['auto', 'auto', 'auto', 'auto', 'auto'],
            heights: 20,
            headerRows: 1,
            body: [
                [{ text: 'Deviation', bold: true, fillColor: '#c0c0c0', },
                { text: 'Level', bold: true, fillColor: '#c0c0c0', },
                { text: 'Category', bold: true, fillColor: '#c0c0c0', },
                { text: 'Deviation', bold: true, fillColor: '#c0c0c0', },
                { text: 'Owners', bold: true, fillColor: '#c0c0c0', }
                ],

                ...inspectionchecklistTableGenerator(go95InspData.output.go95DeviationsRefData)

            ]
        }
    }

    let remediationSummaryHeading = {
        text: 'Remediation Summary',
        fontSize: 14,
        bold: true,
    }

    let remediationSummaryTable = {
        fontSize: 10,
        table: {
            widths: ['auto', 'auto', 'auto', 'auto', 'auto'],
            heights: 20,
            headerRows: 1,
            body: [
                [{ text: 'Deviation', bold: true, fillColor: '#c0c0c0', },
                { text: 'Level', bold: true, fillColor: '#c0c0c0', },
                { text: 'Completed by', bold: true, fillColor: '#c0c0c0', },
                { text: 'Completed Date', bold: true, fillColor: '#c0c0c0', },
                { text: 'Comments', bold: true, fillColor: '#c0c0c0', }
                ],

                ...remediationSummaryTableGenerator(remediationList)

            ]
        }
    }

    let imagesHeading = {
        text: 'Photos',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }

    let images = attachmentsPDFData;

    content.push(heading);
    content.push(hrLine);
    content.push(go95InspectionandSiteInfo);
    content.push(newLineString);
    content.push(go95DeviationSummaryHeading);
    content.push(go95DeviationSummaryTable)
    if (remediationList.length > 0) {
        content.push(newLineString)
        content.push(remediationSummaryHeading);
        content.push(remediationSummaryTable)
    }
    content.push(newLineString)
    content.push(inspectionChecklistHeading);
    content.push(inspectionChecklistTable)

    content.push(newLineString);
    if (images.length) {
        content.push(imagesHeading);
        content.push(...images);
    }

    var docDefinition = {
        content
    };
    var pdfDoc = printer.createPdfKitDocument(docDefinition);
    let result = null;
    let chunks = [];
    let siteName = go95InspData.output.poleData[0]['SITE_NAME'].replace(/[^a-zA-Z0-9]/g, '_')
    let psLocId = go95InspData.output.poleData[0]['PS_LOCATION_ID'], vendorName = go95InspData && go95InspData.siteInfo && go95InspData.siteInfo.vendorName ? go95InspData.siteInfo.vendorName : ''
    let date = go95InspData.output.poleAttributeDataFromOpstracker['inspection_date'] ? moment(go95InspData.output.poleAttributeDataFromOpstracker['inspection_date'].split(' ')[0], 'YYYY-MM-DD').format('MM/DD/YYYY') : '';
    let remediationFileName = remediationList.length > 0 ? "&Remediation-" : '-';
    let fileName = `${siteName}` + "-Inspection" + `${remediationFileName}` + `${vendorName}` + "-" + `${date ? date.split('/')[2] : ''}` + ".pdf"
    logger.info('fileName', fileName)
    pdfDoc.on('data', function (chunk) {
        chunks.push(chunk);
    });

    pdfDoc.on('end', function () {
        result = Buffer.concat(chunks);
        let pdfBase64 = 'data:application/pdf;base64,' + result.toString('base64');
        let files = [{
            "name": fileName,
            "description": " Inspection PDF file created on " + new Date().toDateString(),
            "size": Buffer.byteLength(result),
            "data": pdfBase64
        }]
        logger.info('PDF documnet created successfully : ')
        cb(files);
    });

    //pdfDoc.pipe(fs.createWriteStream(config.fileUpload.path + '/' + 'InspectionFile.pdf'));
    pdfDoc.end();
}

var generateTowerInspectionFile = function (data, attachmentsPDFData, cb) {
    let content = [];
    let newLineString = '\n';
    let towerInspData = data;
    let minorInspectionData = towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_CATEGORY == 'Minor Maintenance')
    let inspectionData = towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_CATEGORY == 'Inspection'), completedBasicData = towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_CATEGORY == 'TOWER INSPECTION')
    let foundationData = towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_CATEGORY == 'Tower Foundation Measurements')



    function foundationTable(foundData) {
        let data = [];
        let fdata = foundData.filter(i => i.ATTRIBUTE_SUBCATEGORY == "Required Foundation")
        if (fdata && fdata.length) {
            for (var i = 0; i < fdata.length; i++) {

                data.push([
                    { text: fdata[i].ATTRIBUTE_NAME, alignment: 'center' },
                    { text: fdata[i].ATTRIBUTE_VALUE.split('^')[0], alignment: 'center' },
                    { text: fdata[i].ATTRIBUTE_VALUE.split('^')[1], alignment: 'center' },
                    { text: fdata[i].ATTRIBUTE_VALUE.split('^')[2], alignment: 'center' },
                    { text: fdata[i].ATTRIBUTE_VALUE.split('^')[3], alignment: 'center' }
                ], )

            }
        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }
    function inventoryMTable(foundData) {
        let data = [];
        let idata = foundData.filter(i => i.ATTRIBUTE_SUBCATEGORY == "Tower Inventory")
        for (var i = 0; i < idata.length; i++) {

            data.push([
                { text: idata[i].ATTRIBUTE_NAME, alignment: 'center' },
                { text: idata[i].ATTRIBUTE_VALUE.split('^')[0], alignment: 'center' },
                { text: idata[i].ATTRIBUTE_VALUE.split('^')[1], alignment: 'center' },
                { text: idata[i].ATTRIBUTE_VALUE.split('^')[2], alignment: 'center' }
            ], )

        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }
    function latTowerInfo(basicData) {
        let data = [];
        for (var i = 0; i < 7; i++) {

            if (basicData && basicData.length > 0) {
                data.push([
                    { text: basicData[i].ATTRIBUTE_NAME, bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: basicData[i].ATTRIBUTE_VALUE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                    { text: basicData[++i].ATTRIBUTE_NAME, bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: basicData[i].ATTRIBUTE_VALUE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }

                ], )
            }
            else data = []

        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }

    function safetyTowerInfo(basicData) {
        let data = [];
        for (var i = 8; i < basicData.length; i = i + 2) {
            let safteyData = [
                { text: basicData[i].ATTRIBUTE_NAME, bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: basicData[i].ATTRIBUTE_VALUE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },]

            i + 1 < basicData.length ? safteyData.push(
                ...[
                    { text: basicData[i + 1].ATTRIBUTE_NAME, bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                    { text: basicData[i + 1].ATTRIBUTE_VALUE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }]) :
                safteyData.push(
                    ...[
                        { text: '', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                        { text: '', fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }]);
            data.push(safteyData, )
        }
        if (data.length == 0) {
            data = [[]];
        }
        return data;
    }

    function inspectionItemsData(inspItems) {
        let data = [];
        for (var i = 0; i < inspItems.length; i++) {

            data.push([
                inspItems[i].ATTRIBUTE_NAME,
                {
                    text: inspItems[i].ATTRIBUTE_VALUE,
                    fillColor: (inspItems[i].ATTRIBUTE_VALUE === 'Pass' ? 'green' : inspItems[i].ATTRIBUTE_VALUE === 'Observed non-impacting' ? 'yellow'
                        : inspItems[i].ATTRIBUTE_VALUE === 'Observed potentially impacting' ? '#fab505' : inspItems[i].ATTRIBUTE_VALUE === 'Impacting' ? '#2b79e0' : inspItems[i].ATTRIBUTE_VALUE === 'Critical' ? 'red' : 'white')
                },
                inspItems[i].ATTRIBUTE_SUBCATEGORY, inspItems[i].ATTRIBUTE_FIELDS, inspItems[i].ATTRIBUTE_COMMENTS
            ], )

        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }

    function deficData(inspItems) {
        let data = [];
        let defItems = inspItems.filter(i => i.ATTRIBUTE_VALUE !== 'Pass' && i.ATTRIBUTE_VALUE !== 'N/A')
        if (defItems && defItems.length > 0) {
            for (var i = 0; i < defItems.length; i++) {

                data.push([
                    defItems[i].ATTRIBUTE_NAME,
                    {
                        text: defItems[i].ATTRIBUTE_VALUE,
                        fillColor: (defItems[i].ATTRIBUTE_VALUE === 'Pass' ? 'green' : defItems[i].ATTRIBUTE_VALUE === 'Observed non-impacting' ? 'yellow'
                            : defItems[i].ATTRIBUTE_VALUE === 'Observed potentially impacting' ? '#fab505' : defItems[i].ATTRIBUTE_VALUE === 'Impacting' ? '#2b79e0' : defItems[i].ATTRIBUTE_VALUE === 'Critical' ? 'red' : 'white')
                    },
                    defItems[i].ATTRIBUTE_SUBCATEGORY, defItems[i].ATTRIBUTE_FIELDS, defItems[i].ATTRIBUTE_COMMENTS
                ], )


            }
        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }

    function minorInspectionItemsData(minorInspItems) {
        let data = [];
        for (var i = 0; i < minorInspItems.length; i++) {
            data.push([minorInspItems[i].ATTRIBUTE_NAME, minorInspItems[i].ATTRIBUTE_FIELDS, minorInspItems[i].ATTRIBUTE_VALUE], )
        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }


    let heading = {
        text: 'Tower Inspection',
        style: 'main-heading',
        fontSize: 16,
        bold: true,
        alignment: 'center'
    };

    let subHeading = {
        text: 'Verizon Visual Condition Assesment',
        style: 'main-heading',
        fontSize: 14,
        bold: true,
        alignment: 'center'
    }

    let hrLine = {
        table: {
            widths: ['*',],
            body: [
                [{
                    border: [false, true, false, false],
                    text: ''
                }],
            ]
        }
    };

    let siteAndInspectionInfo = {
        margin: [70, 10, 10, 10],
        layout: 'noBorders',
        layout: {
            hLineWidth: function (i, node) {
                return (i === 0 || i === 4 || i === node.table.body.length) ? 1 : 0;
            },
            vLineWidth: function (i, node) {
                return (i === 0 || i === node.table.widths.length) ? 1 : 0
            },
        },
        fontSize: 10,
        table: {
            widths: [130, 200],
            heights: 20,
            body: [
                [{
                    text: 'Site Info',
                    bold: true,
                    colSpan: 2,
                    fontSize: 12,
                    alignment: 'center',
                    fillColor: '#c0c0c0'
                },
                    ''//for dummy col to support colSpan
                ],
                [{
                    text: 'Site Name:',
                    width: 120,
                    bold: true,
                    alignment: 'right'
                }, {
                    color: '#444',
                    text: towerInspData.output.towerAttributeData[0]['PM_LOCATION_NAME']
                }
                ],
                [{
                    text: 'Site No:',
                    width: 120,
                    bold: true,
                    alignment: 'right'
                }, {
                    color: '#444',
                    text: towerInspData.output.towerData[0]['SITE_ID']
                }
                ],
                [{
                    text: 'Completion Date:',
                    width: 120,
                    bold: true,
                    alignment: 'right'
                }, {
                    color: '#444',
                    text: towerInspData.output.towerAttributeData[0]['PM_ITEM_COMPLETED_DATE']
                }
                ],
                [{
                    text: 'Inspection Info',
                    bold: true,
                    fontSize: 12,
                    colSpan: 2,
                    alignment: 'center',
                    fillColor: '#c0c0c0'
                },
                    ''//for dummy col to support colSpan
                ],
                [{
                    text: 'Inspection Company:',
                    width: 120,
                    bold: true,
                    alignment: 'right'
                }, {
                    color: '#444',
                    text: towerInspData && towerInspData.siteInfo && towerInspData.siteInfo.vendorName ? towerInspData.siteInfo.vendorName : ''
                }
                ],
                [{
                    text: 'Address:',
                    width: 120,
                    bold: true,
                    alignment: 'right'
                }, {
                    color: '#444',
                    text: towerInspData.output.towerData[0]['SITE_ADDRESS']
                }
                ],
                [{
                    text: 'City/State/Zip Code:',
                    width: 120,
                    bold: true,
                    alignment: 'right'
                }, {
                    color: '#444',
                    text: towerInspData.output.towerData[0]['SITE_CITY']
                }
                ]
            ]
        }
    }

    let towerHeadingImage = {
        image: 'data:image/png;base64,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',
        margin: [10, 20],
        width: 500,
        height: 400,
        pageBreak: 'after'
    };

    let siteSevearityIndex = {
        margin: [70, 10, 10, 10],
        alignment: 'center',
        layout: {
            hLineWidth: function (i, node) {
                return (i === 0 || i === 1 || i === node.table.body.length) ? 1 : 0;
            },
            vLineWidth: function (i, node) {
                return (i === 0 || i === node.table.widths.length) ? 1 : 0
            },
        },
        fontSize: 10,
        table: {
            widths: [130, 200],
            body: [
                [{
                    text: 'Site Severity Deficiency Matrix',
                    bold: true,
                    colSpan: 2,
                    fontSize: 12,
                    fillColor: '#c0c0c0'
                },
                    ''//for dummy col to support colSpan
                ],

                [{
                    border: [true, false, false, false],
                    text: 'Pass'
                }, {
                    border: [false, false, true, false],
                    fillColor: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == 'PASS').length > 0 ? 'green' : 'white',
                    text: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == 'PASS').length + ''
                }],
                [{
                    border: [true, false, false, false],
                    text: 'Non-Impacting'
                }, {
                    border: [false, false, true, false],
                    fillColor: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == 'OBSERVED NON-IMPACTING').length > 0 ? 'yellow' : 'white',
                    text: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == 'OBSERVED NON-IMPACTING').length + ''
                }],
                [{
                    border: [true, false, false, false],
                    text: 'Potentially Impacting'
                }, {
                    border: [false, false, true, false],
                    fillColor: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == "OBSERVED POTENTIALLY IMPACTING").length > 0 ? 'orange' : 'white',
                    text: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == "OBSERVED POTENTIALLY IMPACTING").length + ''
                }],
                [{
                    border: [true, false, false, false],
                    text: 'Impacting'
                }, {
                    border: [false, false, true, false],
                    fillColor: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == 'IMPACTING').length > 0 ? '#2b79e0' : 'white',
                    text: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == 'IMPACTING').length + ''
                }],
                [{
                    border: [true, false, false, true],
                    text: 'Critical'
                }, {
                    border: [false, false, true, true],
                    fillColor: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == 'CRITICAL').length > 0 ? 'red' : 'white',
                    text: towerInspData.output.towerAttributeData.filter(i => i.ATTRIBUTE_VALUE?.toUpperCase() == 'CRITICAL').length + ''
                }],
            ]
        }
    }

    let latticeSafetyHeading = {
        text: 'Safety Climb Information',
        fontSize: 14,
        bold: true,
        alignment: 'center'
    }
    let towerInspectionHeading = {
        text: 'Lattice Self-Support Tower Information',
        fontSize: 14,
        bold: true,
        alignment: 'center',
        pageBreak: 'before'
    }
    let latticeHeading = {
        text: 'Lattice Self-Support Detail Information',
        fontSize: 14,
        bold: true,
        alignment: 'center'
    }
    let latticeInfo = {
        table: {
            widths: ['*', '*', '*', '*'],
            heights: 20,
            body: [
                [{ text: 'Verizon Site Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerAttributeData[0]['PM_LOCATION_NAME'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Verizon Site Id:', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerAttributeData[0]['PS_LOCATION_ID'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Site Address', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerData[0]['SITE_ADDRESS'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Site City', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerData[0]['SITE_CITY'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Latitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerData[0]['SITE_LATITUDE'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Longitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerData[0]['SITE_LONGITITUDE'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Inspection Company', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData && towerInspData.siteInfo && towerInspData.siteInfo.vendorName ? towerInspData.siteInfo.vendorName : '', fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Inspector\'\s Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerAttributeData[0]['INSP_COMPLETED_BY'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Tower Owner', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerData[0].EQUIPMENT_INFO[0].tower_managed_by, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Tower Owner Site #', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerData[0]['PS_LOCATION_ID'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'ASR #', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Inspection Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: moment(towerInspData.output.towerAttributeData[0]['PM_ITEM_COMPLETED_DATE'].split(' ')[0], 'DD-MMM-YY').format('MM/DD/YYYY'), fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

                [{ text: 'Inspection Comments', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: towerInspData.output.towerAttributeData[0]['INSP_COMMENTS'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                // belwo two lines are for empty column to make the no of columns(2) uniform
                { text: '', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

            ],

        },
    }

    let latticeTowerInfo = {
        table: {
            widths: ['*', '*', '*', '*'],
            heights: 20,
            body: [

                ...latTowerInfo(completedBasicData)


            ],

        },
    }

    let latticeSafetyInfo = {
        table: {
            widths: ['*', '*', '*', '*'],
            heights: 20,
            body: [

                ...safetyTowerInfo(completedBasicData)


            ],

        },
    }

    let deficienciesHeading = {
        text: 'Deficiencies',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }
    let minorMHeading = {
        text: 'Minor Maintenance',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }

    let minorMaintainance = {
        fontSize: 10,
        table: {
            widths: ['*', '*', '*'],
            heights: 20,
            headerRows: 1,
            body: [
                [{ text: 'Minor Maintenance Item', bold: true, fillColor: '#c0c0c0', },
                { text: 'Quantity', bold: true, fillColor: '#c0c0c0', },
                { text: 'Cost$', bold: true, fillColor: '#c0c0c0', }
                ],

                ...minorInspectionItemsData(minorInspectionData)

            ]
        }
    }

    let inspectionHeading = {
        text: 'Inspection',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }

    let inspectionPDF = {
        fontSize: 10,
        table: {
            widths: [200, 'auto', 'auto', 'auto', 'auto'],
            headerRows: 1,
            margin: [0, 10, 0, 0],
            body: [
                [{ text: 'Assessment Item', style: 'tableHeader', fillColor: '#dddddd', },
                { text: 'Rating', style: 'tableHeader', fillColor: '#dddddd', },
                { text: 'Category', style: 'tableHeader', fillColor: '#dddddd', },
                { text: 'Photo(file name)', style: 'tableHeader', fillColor: '#dddddd', },
                { text: 'Comments', style: 'tableHeader', fillColor: '#dddddd', }],

                ...inspectionItemsData(inspectionData)
            ],
        }
    }
    let defData = {
        fontSize: 10,
        table: {
            widths: [200, 'auto', 'auto', 'auto', 'auto'],
            headerRows: 1,
            margin: [0, 10, 0, 0],
            body: [
                [{ text: 'Assessment Item', style: 'tableHeader', fillColor: '#dddddd', },
                { text: 'Rating', style: 'tableHeader', fillColor: '#dddddd', },
                { text: 'Category', style: 'tableHeader', fillColor: '#dddddd', },
                { text: 'Photo(file name)', style: 'tableHeader', fillColor: '#dddddd', },
                { text: 'Comments', style: 'tableHeader', fillColor: '#dddddd', }],

                ...deficData(inspectionData)
            ],
        }
    }
    let inspectionNotes = {
        fontSize: 10,
        text: 'Note: Assessment based on visual assessment on-site and through examination of photographs. Ratings should be used as a guideline of general condition only. The Contractor is responsible for and shall create and follow a fall protection plan that is site specific and takes into account the SOW (Scope of Work) to be performed. In the event that the safety climb cable is to be utilized as part of this fall protection plan, it is the Contractor\'\s responsibility to inspect the safety climb prior to use, to ensure it is free of defects, damage or conditions that impacts its use.'
    }

    let foundationMeasurementsHeading = {
        text: 'Tower Foundation Measurements',
        fontSize: 14,
        bold: true,
        alignment: 'center',
        pageBreak: 'before'
    }

    let foundationMeasurementsSubHeading = {
        text: 'All measurements to be recorded as a decimal(example 1-1/2"=1.5")',
        fontSize: 12,
        alignment: 'center'
    }
    let towerFoundationImage = {
        image: 'data:image/png;base64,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',
        margin: [10, 20],
        width: 300,
        height: 300,
        alignment: 'center'
    };

    let towerFoundationTable = {
        fontSize: 10,
        table: {
            widths: [200, '*', '*', '*', '*'],
            headerRows: 2,
            margin: [0, 10, 0, 0],
            body: [
                [{ text: 'Required Foundation \n Measurements in Inches/Feet', rowSpan: 2, style: 'tableHeader', alignment: 'center', fillColor: '#dddddd', },
                { text: '\n Leg A', rowSpan: 2, style: 'tableHeader', alignment: 'center', fillColor: '#dddddd', },
                { text: '\n Leg B', rowSpan: 2, style: 'tableHeader', alignment: 'center', fillColor: '#dddddd', },
                { text: '\n Leg C', rowSpan: 2, style: 'tableHeader', alignment: 'center', fillColor: '#dddddd', },
                { text: '\n Leg D', rowSpan: 2, style: 'tableHeader', alignment: 'center', fillColor: '#dddddd', }],

                ...foundationTable(foundationData)
            ],
            alignment: 'center'
        }
    }
    let foundationNotes = {
        text: 'Notes:',
        fontSize: 12,
        bold: true,
        decoration: 'underline',
        // alignment: 'center'
    }
    let foundationNotepoints = {
        fontSize: 10,

        text:
        '(1) Single support or Northern most leg (301-60 degrees)\n(2) Southeastern leg (61-180 degrees)\n(3) Southwestern leg (181-300 degrees)\n(4) Fourth support leg\n(5) Impacting Ratings must be noted on Site Information Summary\n(6) Measurements exceeding tolerance must be noted on Site Information Summary'


    }
    let inventoryImage = {
        image: 'data:image/png;base64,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',
        margin: [10, 20],
        width: 250,
        height: 250,
        alignment: 'center'
    }
    let inventoryTable = {
        fontSize: 10,
        table: {
            widths: [120, '*', '*', '*'],
            headerRows: 2,
            margin: [0, 10, 0, 0],
            body: [
                [{ text: '\n Tower Inventory', rowSpan: 2, style: 'tableHeader', alignment: 'center', fillColor: '#dddddd', },
                { text: 'Height(Feet)\n (AGL)', rowSpan: 2, style: 'tableHeader', alignment: 'center', fillColor: '#dddddd', },
                { text: 'Appurtenance\n Owner  Type', rowSpan: 2, colSpan: 2, style: 'tableHeader', alignment: 'center', fillColor: '#dddddd', },
                { text: 'Owner  Type', rowSpan: 2, style: 'tableHeader', fillColor: '#dddddd', },
                ],

                ...inventoryMTable(foundationData)
            ],
        }
    }
    let inventoryGroup = {
        columns: [
            inventoryTable,
            inventoryImage
        ]
    }



    let imagesHeading = {
        text: 'Photos',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }

    let images = attachmentsPDFData;

    content.push(heading);
    content.push(newLineString);
    content.push(subHeading);
    content.push(newLineString);
    content.push(hrLine);
    content.push(siteAndInspectionInfo);
    content.push(newLineString);
    content.push(siteSevearityIndex)
    content.push(newLineString);
    content.push(latticeHeading);
    content.push(newLineString);
    content.push(latticeInfo);
    content.push(newLineString);
    content.push(towerInspectionHeading);
    content.push(newLineString);
    content.push(latticeTowerInfo);
    content.push(newLineString);
    content.push(latticeSafetyHeading);

    content.push(newLineString);
    content.push(latticeSafetyInfo);

    content.push(newLineString);
    content.push(newLineString);
    inspectionData.filter(i => i.ATTRIBUTE_VALUE !== 'Pass' && i.ATTRIBUTE_VALUE !== 'N/A').length > 0 ? content.push(deficienciesHeading) : null;
    inspectionData.filter(i => i.ATTRIBUTE_VALUE !== 'Pass' && i.ATTRIBUTE_VALUE !== 'N/A').length > 0 ? content.push(defData) : null;

    content.push(newLineString);
    minorInspectionData.length > 0 ? content.push(minorMHeading) : null;
    minorInspectionData.length > 0 ? content.push(minorMaintainance) : null;

    content.push(newLineString);
    content.push(inspectionHeading);
    content.push(newLineString);
    content.push(inspectionPDF);
    content.push(inspectionNotes);
    content.push(newLineString);
    content.push(foundationMeasurementsHeading);
    content.push(newLineString);
    content.push(foundationMeasurementsSubHeading);
    content.push(newLineString);
    content.push(towerFoundationImage);
    content.push(newLineString);
    content.push(towerFoundationTable);
    content.push(foundationNotes);
    content.push(foundationNotepoints);
    content.push(newLineString);
    content.push(inventoryImage);
    content.push(inventoryTable);

    content.push(newLineString);
    if (images.length) {
        content.push(imagesHeading);
        content.push(...images);
    }

    var docDefinition = {
        content
    };
    var pdfDoc = printer.createPdfKitDocument(docDefinition);
    let result = null;
    let chunks = [];
    let siteName = towerInspData.output.towerAttributeData[0]['PM_LOCATION_NAME'].replace(/[^a-zA-Z0-9]/g, '_')
    let psLocId = towerInspData.output.towerAttributeData[0]['PS_LOCATION_ID'], vendorId = towerInspData && towerInspData.siteInfo && towerInspData.siteInfo.vendorId ? towerInspData.siteInfo.vendorId : ''
    let date = towerInspData.output.towerAttributeData[0]['PM_ITEM_COMPLETED_DATE'] ? moment(towerInspData.output.towerAttributeData[0]['PM_ITEM_COMPLETED_DATE'].split(' ')[0], 'DD-MMM-YY').format('MM/DD/YYYY') : ''
    let fileName = `${siteName}` + `${psLocId}` + "-TowerInsp-" + `${vendorId}` + "-" + `${date ? date.split('/')[2] : ''}` + ".pdf"
    logger.info('fileName', fileName)
    pdfDoc.on('data', function (chunk) {
        chunks.push(chunk);
    });
    pdfDoc.on('end', function () {
        result = Buffer.concat(chunks);
        let pdfBase64 = 'data:application/pdf;base64,' + result.toString('base64');
        let files = [{
            "name": fileName,
            "description": " Inspection PDF file created on " + new Date().toDateString(),
            "size": Buffer.byteLength(result),
            "data": pdfBase64
        }]
        logger.info('PDF documnet created successfully : ')
        cb(files);
    });

    //pdfDoc.pipe(fs.createWriteStream(config.fileUpload.path + '/' + 'InspectionFile.pdf'));
    pdfDoc.end();

}

var hvacResultCloseOutPkg = function (data, attachmentsPDFData, cb) {
    let content = [];
    let newLineString = '\n';
    let hvacResultData = data;
    let mainHeading = {
        text: 'Verizon HVAC Preventive Maintenance Report',
        fontSize: 14,
        bold: true,
        alignment: 'center'
    }
    let pmResultHeading = {
        text: 'PM Result',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }
    let summarySection = {
        text: 'Summary',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }
    let PM_DATE = hvacResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE ?
        moment(hvacResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE
            .split('T')[0], 'YYYY-MM-DD').format('MM/DD/YYYY') : ''
    let VENDOR_TECHNAME = hvacResultData.attributeData.find(v => v.INSP_COMPLETED_BY)
    let HVAC_CONTROLLER_MODEL = hvacResultData.attributeData.find(v=> v.ATTRIBUTE_ID == '67')
    let HVAC_CONTROLLER_TYPE = hvacResultData.attributeData.find(v=> v.ATTRIBUTE_ID == '60')
    let PM_COMMENTS = hvacResultData.attributeData.find(v => v.INSP_COMMENTS)
    let MDG_ID = hvacResultData.attributeData.find(v => v.MDG_ID)
    VENDOR_TECHNAME = VENDOR_TECHNAME ? VENDOR_TECHNAME.INSP_COMPLETED_BY : '';
    PM_COMMENTS = PM_COMMENTS ? PM_COMMENTS.INSP_COMMENTS : ''
    HVAC_CONTROLLER_MODEL = HVAC_CONTROLLER_MODEL ? HVAC_CONTROLLER_MODEL.ATTRIBUTE_VALUE : ""
    HVAC_CONTROLLER_TYPE = HVAC_CONTROLLER_TYPE ? HVAC_CONTROLLER_TYPE.ATTRIBUTE_VALUE : ""
    MDG_ID = MDG_ID ? MDG_ID.MDG_ID : hvacResultData?.sitesInfo[0]['mdg_id'] ? hvacResultData.sitesInfo[0]['mdg_id'] : null

    let excludesKeys = ['PM_DATE', 'VENDORTECHNAME', 'COMMENTS']
    let submittedUnitGrps = hvacResultData.attributeData.filter(i => !!i.ATTRIBUTE_COMMENTS).map(v => v.ATTRIBUTE_COMMENTS).reduce((unique, item) => {
        return unique.includes(item) ? unique : [...unique, item]
    }, [])
    
    function summaryData(attributeData, submittedUnitGrps){
        let add=0, remove=0, update = 0;
        let data=[]
        if(submittedUnitGrps.length>0){
            submittedUnitGrps.map((val, i) => {
                let secondData = attributeData.find(v => v.ATTRIBUTE_CATEGORY == "0"
                    && v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`));
                let pmVerifyAttributeData = attributeData.filter(v => v.ATTRIBUTE_CATEGORY &&
                        v.ATTRIBUTE_CATEGORY.includes('2-') &&
                        v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`));
                    if(secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("ADD")){
                        add++;
                    }
                    if(secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("REMOVE")){
                        remove++;
                    }
                    if (secondData && secondData.ATTRIBUTE_VALUE  && secondData.ATTRIBUTE_VALUE == 'Yes') {
                        if(!(secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("ADD"))){  
                        for (var i = 0; i < pmVerifyAttributeData.length; i++) {
                            if((pmVerifyAttributeData[i].ATTRIBUTE_FIELDS && (pmVerifyAttributeData[i].ATTRIBUTE_FIELDS != pmVerifyAttributeData[i].ATTRIBUTE_VALUE)) ){
                                update ++;
                            }
                        }
                    }
                   
                    }
            })

        }
        if(add > 0){
            data.push([
                {
                    text : `${add}` > 1 ? `${add} Units Added` : `${add} Unit Added`,
                    fontSize: 11,
                    bold: true,
                    alignment: 'left',
                },
                
            ])
            if (submittedUnitGrps.length > 0) {
                submittedUnitGrps.map((val, i) => {
                    let secondData = attributeData.find(v => v.ATTRIBUTE_CATEGORY == "0"
                        && v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`));
                
                    if(secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("ADD")){
                        let serialNo = secondData.ATTRIBUTE_FIELDS.split("^")[1] ? secondData.ATTRIBUTE_FIELDS.split("^")[1] : "";
                        let modelNo = secondData.ATTRIBUTE_FIELDS.split("^")[2] ? secondData.ATTRIBUTE_FIELDS.split("^")[2] : "";
                        // data.push([
                        //     {
                        //         text: `HVAC Unit ${i + 1}   Serial Number : ${serialNo}  Model : ${modelNo}`,
                        //         fontSize: 11,
                        //         alignment: 'left'
                        //     },
                        // ])
                        data.push([ { table: {
                            widths: ['auto', 'auto', 'auto', 'auto','auto'],
                            heights: 0,
                            body: [
                                [{ text: `HVAC Unit ${i + 1}`, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' },
                                { text: 'Serial Number : ', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                                { text: `${serialNo} ,`, fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                                { text: 'Model : ', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                                { text: modelNo, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                                ],
                               
                            
                            ]
                        }
                    },
                ])
                    }      
                })
            }
        }
        if(remove > 0){
            data.push([
                newLineString,
                {
                    text : `${remove}` > 1 ? `${remove} Units Removed` : `${remove} Unit Removed`,
                    fontSize: 11,
                    bold: true,
                    alignment: 'left',
                },
            ])
            if (submittedUnitGrps.length > 0) {
                submittedUnitGrps.map((val, i) => {
                    let secondData = attributeData.find(v => v.ATTRIBUTE_CATEGORY == "0"
                        && v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`));
                
                    if(secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("REMOVE")){
                        let serialNo = secondData.ATTRIBUTE_FIELDS.split("^")[1] ? secondData.ATTRIBUTE_FIELDS.split("^")[1] : "";
                        let modelNo = secondData.ATTRIBUTE_FIELDS.split("^")[2] ? secondData.ATTRIBUTE_FIELDS.split("^")[2] : "";
                        // data.push([
                        //     {
                        //         text: `HVAC Unit ${i + 1}    ${serialNo}    ${modelNo}`,
                        //         fontSize: 11,
                        //         alignment: 'left'
                        //     },
                           
                        // ])
                        data.push([ { table: {
                            widths: ['auto', 'auto', 'auto', 'auto','auto'],
                            heights: 0,
                            body: [
                                [{ text: `HVAC Unit ${i + 1}`, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' },
                                { text: 'Serial Number : ', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                                { text: `${serialNo} ,`, fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                                { text: 'Model : ', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                                { text: modelNo, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                                ],
                               
                            
                            ]
                        }
                    },
                ])
                    }
                       
                        
                })
            }
        }
        if(update > 0){
            data.push([
                newLineString,
                {
                    text : `${update}` > 1 ? `${update} Updations` : `${update} Updation`,
                    fontSize: 11,
                    bold: true,
                    alignment: 'left',
                },
            ])
            if (submittedUnitGrps.length > 0) {
                submittedUnitGrps.map((val, i) => {
                    let secondData = attributeData.find(v => v.ATTRIBUTE_CATEGORY == "0"
                        && v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`));
                
                        let pmVerifyAttributeData = attributeData.filter(v => v.ATTRIBUTE_CATEGORY &&
                            v.ATTRIBUTE_CATEGORY.includes('2-') &&
                            v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`));
                         
                            
                            if (secondData && secondData.ATTRIBUTE_VALUE && secondData.ATTRIBUTE_VALUE == 'Yes') {
                        if(!(secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("ADD"))){
                                for (var i = 0; i < pmVerifyAttributeData.length; i++) {
                                    if((pmVerifyAttributeData[i].ATTRIBUTE_FIELDS && (pmVerifyAttributeData[i].ATTRIBUTE_FIELDS != pmVerifyAttributeData[i].ATTRIBUTE_VALUE)) ){
                                // data.push([
                                //         { text: `${pmVerifyAttributeData[i].ATTRIBUTE_NAME}     ${pmVerifyAttributeData[i].ATTRIBUTE_FIELDS} ->  ${pmVerifyAttributeData[i].ATTRIBUTE_VALUE}`
                                //             , 
                                //             fontSize: 11,
                                //             alignment: 'left', 
                                //         },
                                //        ])

                                       data.push([ { table: {
                                        widths: ['auto', 'auto', 'auto'],
                                        heights: 0,
                                        body: [
                                            [{ text: `${pmVerifyAttributeData[i].ATTRIBUTE_NAME}`, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' },
                                            { text: `${pmVerifyAttributeData[i].ATTRIBUTE_FIELDS}  ->`, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                                            { text: `${pmVerifyAttributeData[i].ATTRIBUTE_VALUE}`, fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                                            ],
                                           
                                        
                                        ]
                                    }
                                },
                            ])
                                    }
                                }
                            }
                            }  
                })
            }

           
        }
       
        return data;
    }
    let summarydata = summaryData (hvacResultData.attributeData, submittedUnitGrps)
    let primaryResultData = {
        table: {
            widths: ['*', '*', '*', '*'],
            heights: 20,
            body: [
                [{ text: 'Site Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.pmItemInfo.PM_LOCATION_NAME, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'MDGLC', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: MDG_ID, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'Site Address', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.sitesInfo[0]['address'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'City', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.sitesInfo[0]['city'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'County', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.sitesInfo[0]['county'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'State', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.sitesInfo[0]['st'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'Latitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.sitesInfo[0]['latitude_decimal'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Longitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.sitesInfo[0]['longitude_decimal'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PM Company', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.pmListData.VENDOR_NAME, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PO Number', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.pmListData.PO_NUM, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PO Line', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.pmItemInfo.LINE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PO Schedule', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: hvacResultData.pmItemInfo.SCHEDULE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'HVAC Controller Type', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: HVAC_CONTROLLER_TYPE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'HVAC Controller Model', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: HVAC_CONTROLLER_MODEL, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PM Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: PM_DATE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PM Tech Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: VENDOR_TECHNAME, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],     
                [{ text: 'PM Comments', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: PM_COMMENTS, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: '', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

            ]
        }
    }

    function pmResultData(attributeData, submittedUnitGrps) {
        let data = [];
        let pmRepairData = attributeData.filter(v => v.ATTRIBUTE_CATEGORY &&
            v.ATTRIBUTE_CATEGORY.includes('4-'));
        if (submittedUnitGrps.length > 0) {
            submittedUnitGrps.map((val, i) => {
                let secondData = attributeData.find(v => v.ATTRIBUTE_CATEGORY == "0"
                    && v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`));
                let pmVerifyAttributeData = attributeData.filter(v => v.ATTRIBUTE_CATEGORY &&
                    v.ATTRIBUTE_CATEGORY.includes('2-') &&
                    v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`));
                let pmDetailsAttributeData = attributeData.filter(v => v.ATTRIBUTE_CATEGORY &&
                    ((v.ATTRIBUTE_CATEGORY.includes('3-') && v.ATTRIBUTE_ID != '60' && v.ATTRIBUTE_ID != '67')) &&
                    v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`) &&
                    (v.ATTRIBUTE_SUBCATEGORY == 'TEXT' || v.ATTRIBUTE_SUBCATEGORY == 'DROPDOWN'));
                let pmQuestionareData = attributeData.filter(v => v.ATTRIBUTE_CATEGORY &&
                    v.ATTRIBUTE_CATEGORY.includes('3-') &&
                    v.ATTRIBUTE_COMMENTS && v.ATTRIBUTE_COMMENTS.includes(`HVAC index ${i + 1}`) &&
                    (v.ATTRIBUTE_SUBCATEGORY == 'RADIOBUTTON'));
                let additionalUnit = secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("ADD") ? "(Additional Unit Added)": ""
                data.push([
                    {
                        text: `HVAC Unit ${i + 1} Details  ${additionalUnit}`,  
                        fontSize: 14,
                        bold: true,
                        alignment: 'left'
                    },
                    newLineString,
                    {
                        text: secondData && secondData.ATTRIBUTE_NAME + '-' + secondData.ATTRIBUTE_VALUE,
                        fontSize: 12,
                        bold: true,
                        alignment: 'center'
                    },
                ])
                if(secondData && secondData.ATTRIBUTE_VALUE == 'No'){
                    if(secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("REMOVE")){
                        let serialno = secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.split("^")[1] ? secondData.ATTRIBUTE_FIELDS.split("^")[1] : ""
                        let modelno = secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.split("^")[2] ? secondData.ATTRIBUTE_FIELDS.split("^")[2] : ""
                        data.push([{ table: {
                            widths: ['12%', '35%', '15%', '35%'],
                            heights: 15,
                            body: [
                                [{ text: 'Model : ', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                                { text: modelno, fontSize: 10, style: 'tableHeader', border: [false, false, false, false], alignment: 'left' },
                                { text: 'Serial Number : ', bold: true, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'right' },
                                { text: serialno, fontSize: 10, border: [false, false, false, false], style: 'tableHeader', alignment: 'left' }
                                ],
                               
                            
                            ]
                        }
                    },
                    newLineString
                ])

                    
            }
                   
                }
                if (secondData && secondData.ATTRIBUTE_VALUE == 'Yes') {
                    if(secondData && secondData.ATTRIBUTE_FIELDS && secondData.ATTRIBUTE_FIELDS.includes("ADD")){
                        data.push([{
                            text: `PM Details to Input`,
                            fontSize: 12,
                            bold: true,
                            alignment: 'left'
                        },
                            newLineString,
                            {
                                fontSize: 10,
                                table: {
                                    widths: ['*', '*'],
                                    heights: 20,
                                    headerRows: 1,
                                    body: [
                                        [{ text: 'HVAC PM Attributes', bold: true, fillColor: '#c0c0c0', },
                                        { text: 'PM Input', bold: true, fillColor: '#c0c0c0', },
                                        ],
                                        ...pmInputProcessDataforAdditional(pmVerifyAttributeData),
                                        ...pmInputProcessDataforAdditional(pmDetailsAttributeData)
        
                                    ]
                                }
                            },
                            newLineString,
                            {
                                text: `PM Questionnaire`,
                                fontSize: 12,
                                bold: true,
                                alignment: 'left'
                            },
                            {
                                fontSize: 10,
                                table: {
                                    widths: ['*', '*', '*'],
                                    heights: 20,
                                    headerRows: 1,
                                    body: [
                                        [{ text: 'HVAC PM Attributes', bold: true, fillColor: '#c0c0c0', },
                                        { text: 'PM Input', bold: true, fillColor: '#c0c0c0', },
                                        { text: 'Reason for Selection', bold: true, fillColor: '#c0c0c0', }
                                        ],
        
                                        ...pmInputProcessData(pmQuestionareData)
        
                                    ]
                                }
                            },
                                newLineString
                    ])
                    }

                    else if(secondData && !secondData.ATTRIBUTE_FIELDS){
                        data.push([{
                            text: `PM Details to Verify`,
                            fontSize: 12,
                            bold: true,
                            alignment: 'left'
                        },
                            newLineString,
                        {
                            fontSize: 10,
                            table: {
                                widths: ['*', '*', '*'],
                                heights: 20,
                                headerRows: 1,
                                body: [
                                    [{ text: 'HVAC PM Attributes', bold: true, fillColor: '#c0c0c0', },
                                    { text: 'Current System Record', bold: true, fillColor: '#c0c0c0', },
                                    { text: 'PM Input', bold: true, fillColor: '#c0c0c0', }
                                    ],
    
                                    ...pmVerifyProcessData(pmVerifyAttributeData)
    
                                ]
                            }
                        },
                            newLineString,
                        {
                            text: `PM Details to Input`,
                            fontSize: 12,
                            bold: true,
                            alignment: 'left'
                        },
                        {
                            fontSize: 10,
                            table: {
                                widths: ['*', '*', '*'],
                                heights: 20,
                                headerRows: 1,
                                body: [
                                    [{ text: 'HVAC PM Attributes', bold: true, fillColor: '#c0c0c0', },
                                    { text: 'PM Input', bold: true, fillColor: '#c0c0c0', },
                                    { text: 'Additional Input', bold: true, fillColor: '#c0c0c0', }
                                    ],
    
                                    ...pmInputProcessData(pmDetailsAttributeData)
    
                                ]
                            }
                        },
                            newLineString,
                        {
                            text: `PM Questionnaire`,
                            fontSize: 12,
                            bold: true,
                            alignment: 'left'
                        },
                        {
                            fontSize: 10,
                            table: {
                                widths: ['*', '*', '*'],
                                heights: 20,
                                headerRows: 1,
                                body: [
                                    [{ text: 'HVAC PM Attributes', bold: true, fillColor: '#c0c0c0', },
                                    { text: 'PM Input', bold: true, fillColor: '#c0c0c0', },
                                    { text: 'Reason for Selection', bold: true, fillColor: '#c0c0c0', }
                                    ],
    
                                    ...pmInputProcessData(pmQuestionareData)
    
                                ]
                            }
                        },
                            newLineString
                        ])
                    }
                }
            })
            pmRepairData.length ?
                data.push([
                    newLineString,
                    {
                        text: `Repair Work`,
                        fontSize: 12,
                        bold: true,
                        alignment: 'left'
                    },
                    {
                        fontSize: 10,
                        table: {
                            widths: ['*', '*'],
                            heights: 20,
                            headerRows: 1,
                            body: [
                                [{ text: 'Repair Attributes', bold: true, fillColor: '#c0c0c0', },
                                { text: 'Value', bold: true, fillColor: '#c0c0c0', }
                                ],

                                ...pmRepairProcessData(pmRepairData)

                            ]
                        }
                    },
                ]) : null

        }
        return data

    }
    let pmResult = pmResultData(hvacResultData.attributeData, submittedUnitGrps);
    function pmRepairProcessData(attributeData) {
        let data = [];
        for (var i = 0; i < attributeData.length; i++) {

            data.push([attributeData[i].ATTRIBUTE_NAME, attributeData[i].ATTRIBUTE_VALUE])

        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }
  function pmInputProcessDataforAdditional(attributeData){
    let data = [];
    for (var i = 0; i < attributeData.length; i++) {

        data.push([attributeData[i].ATTRIBUTE_NAME, attributeData[i].ATTRIBUTE_VALUE])

    }
    if (data.length == 0) {
        data = [[]]
    }
    return data;
  }
    function pmVerifyProcessData(attributeData) {
        let data = [];
        for (var i = 0; i < attributeData.length; i++) {

            data.push([
                { text: attributeData[i].ATTRIBUTE_NAME, bold: true, fillColor: '#c0c0c0', },
                {
                    text: attributeData[i].ATTRIBUTE_FIELDS, bold: true,
                    fillColor: (attributeData[i].ATTRIBUTE_FIELDS && (attributeData[i].ATTRIBUTE_FIELDS != attributeData[i].ATTRIBUTE_VALUE)) ? '#eb596e' : null,
                },
                {
                    text: attributeData[i].ATTRIBUTE_VALUE, bold: true,
                    fillColor: (attributeData[i].ATTRIBUTE_FIELDS && (attributeData[i].ATTRIBUTE_FIELDS != attributeData[i].ATTRIBUTE_VALUE)) ? '#eb596e' : null,
                }])

        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }
    function pmInputProcessData(attributeData) {
        let data = [];
        for (var i = 0; i < attributeData.length; i++) {

            data.push([attributeData[i].ATTRIBUTE_NAME, attributeData[i].ATTRIBUTE_VALUE, attributeData[i].ATTRIBUTE_FIELDS])

        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }
    let images = attachmentsPDFData;
    let imagesHeading = {
        text: 'Photos',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }
    content.push(mainHeading);
    content.push(newLineString);
    content.push(primaryResultData);
    content.push(newLineString);
    content.push(summarySection);
    content.push(newLineString);
    content.push(summarydata);
    content.push(newLineString);
    content.push(pmResultHeading);
    content.push(newLineString);
    content.push(pmResult);
    content.push(newLineString);
    if (images.length) {
        content.push(imagesHeading);
        content.push(...images);
    }
    var docDefinition = {
        content
    };
    var pdfDoc = printer.createPdfKitDocument(docDefinition);
    let date = hvacResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE ?
        moment(hvacResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE
            .split('T')[0], 'YYYY-MM-DD').format('MM/DD/YYYY') : ''
    let chunks = [];
    let siteName = hvacResultData.pmItemInfo.PM_LOCATION_NAME.replace(/[^a-zA-Z0-9]/g, '_');
    let fileName = '';
    if(hvacResultData.erpFlag == "Y"){
         fileName = `HvacPMReport` + "-" + `${siteName}` + "-" + `${date ? date : ''}` + "-" + `${MDG_ID ?  MDG_ID : ''}`;
    }else{
         fileName = `HvacPMReport` + "-" + `${siteName}` + "-" + `${date ? date : ''}`;
    }

    console.log('fileName', fileName)
    pdfDoc.on('data', function (chunk) {
        chunks.push(chunk);
    });
    pdfDoc.on('end', function () {
        result = Buffer.concat(chunks);
        let pdfBase64 = 'data:application/pdf;base64,' + result.toString('base64');
        let files = [{
            "name": fileName,
            "description": "Hvac PM PDF file created on " + new Date().toDateString(),
            "size": Buffer.byteLength(result),
            "data": pdfBase64
        }]
        logger.info('PDF documnet created successfully : ')
        cb(files);
    });
    pdfDoc.end();
}

var miscInspectionPDF = function (data, type, attachmentsPDFData, comments, cb) {
    let content = [];
    let newLineString = '\n';
    let pmResultData = data;
    let mainHeading = {
        text: `Verizon ${type} Preventive Maintenance Report`,
        fontSize: 14,
        bold: true,
        alignment: 'center'
    }
    let pmResultHeading = {
        text: 'PM Result',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }
    let PM_DATE = pmResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE ?
        moment(pmResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE
            .split('T')[0], 'YYYY-MM-DD').format('MM/DD/YYYY') : ''
    let VENDOR_TECHNAME = pmResultData.attributeData.find(v => v.INSP_COMPLETED_BY)
    let PM_COMMENTS = pmResultData.attributeData.find(v => v.INSP_COMMENTS)
    VENDOR_TECHNAME = VENDOR_TECHNAME ? VENDOR_TECHNAME.INSP_COMPLETED_BY : '';
    if(type.includes("LANDSCAPING")){
        PM_COMMENTS = comments ? comments : "";
    }else{
        PM_COMMENTS = PM_COMMENTS ? PM_COMMENTS.INSP_COMMENTS : ''
    }
    let MDGLC = pmResultData?.sitesInfo[0]['mdg_id'] ? pmResultData.sitesInfo[0]['mdg_id'] : null
    let primaryResultData = {
        table: {
            widths: ['*', '*', '*', '*'],
            heights: 20,
            body: [
                [{ text: 'Site Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.pmItemInfo.PM_LOCATION_NAME, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'MDGLC', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: MDGLC, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'Site Address', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.sitesInfo[0]['address'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'City', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.sitesInfo[0]['city'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'County', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.sitesInfo[0]['county'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'State', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.sitesInfo[0]['st'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'Latitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.sitesInfo[0]['latitude_decimal'], fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'Longitude', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.sitesInfo[0]['longitude_decimal'], fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PM Company', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.pmListData.VENDOR_NAME, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PO Number', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.pmListData.PO_NUM, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PO Line', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.pmItemInfo.LINE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PO Schedule', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: pmResultData.pmItemInfo.SCHEDULE, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                
                [{ text: 'PM Date', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: PM_DATE, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: 'PM Tech Name', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: VENDOR_TECHNAME, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],
                [{ text: 'PM Comments', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: PM_COMMENTS, fontSize: 10, style: 'tableHeader', border: [false, false, false, true], alignment: 'left' },
                { text: '', bold: true, fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'right' },
                { text: '', fontSize: 10, border: [false, false, false, true], style: 'tableHeader', alignment: 'left' }
                ],

            ]
        }
    }

    function getPmResultData(attributeData) {
        let data = [];
        if (attributeData.length > 0) {
                data.push([
                    {
                        text: `${type} Work`,
                        fontSize: 12,
                        bold: true,
                        alignment: 'left'
                    },
                    {
                        fontSize: 10,
                        table: {
                            widths: ['*', '*'],
                            heights: 20,
                            headerRows: 1,
                            body: [
                                [{ text: 'Name', bold: true, fillColor: '#c0c0c0', },
                                { text: 'Value', bold: true, fillColor: '#c0c0c0', }
                                ],

                                ...pmProcessData(attributeData)

                            ]
                        }
                    },
                ])

        }
        return data

    }
    let pmResult = getPmResultData(pmResultData.attributeData);
    function pmProcessData(attributeData) {
        let data = [];
        for (var i = 0; i < attributeData.length; i++) {

            data.push([attributeData[i].ATTRIBUTE_NAME, attributeData[i].ATTRIBUTE_VALUE])

        }
        if (data.length == 0) {
            data = [[]]
        }
        return data;
    }

    let images = attachmentsPDFData;
    let imagesHeading = {
        text: 'Photos',
        fontSize: 14,
        bold: true,
        decoration: 'underline',
        alignment: 'center'
    }
    content.push(mainHeading);
    content.push(newLineString);
    content.push(primaryResultData);
    content.push(newLineString);
    content.push(pmResultHeading);
    content.push(newLineString);
    content.push(pmResult);
    content.push(newLineString);
    if (images.length) {
        content.push(imagesHeading);
        content.push(...images);
    }
    var docDefinition = {
        content
    };
    var pdfDoc = printer.createPdfKitDocument(docDefinition);
    let date = pmResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE ?
        moment(pmResultData.pmItemInfo.PM_ITEM_COMPLETED_DATE
            .split('T')[0], 'YYYY-MM-DD').format('MM/DD/YYYY') : ''
    let chunks = [];
    let siteName = pmResultData.pmItemInfo.PM_LOCATION_NAME.replace(/[^a-zA-Z0-9]/g, '_')
    let fileName = `${type}PMReport` + "-" + `${siteName}` + "-" + `${date ? date : ''}`
    console.log('fileName', fileName)
    pdfDoc.on('data', function (chunk) {
        chunks.push(chunk);
    });
    pdfDoc.on('end', function () {
        result = Buffer.concat(chunks);
        let pdfBase64 = 'data:application/pdf;base64,' + result.toString('base64');
        let files = [{
            "name": fileName,
            "description": type+" PM PDF file created on " + new Date().toDateString(),
            "size": Buffer.byteLength(result),
            "data": pdfBase64
        }]
        logger.info('PDF documnet created successfully : ')
        cb(files);
    });
    pdfDoc.end();
}

module.exports = createInspectionPDF;