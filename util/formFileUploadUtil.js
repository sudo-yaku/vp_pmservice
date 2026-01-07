const attachFiles = async (unid, files, uploadDir, category) => {

    var rp = require('request-promise');
    var fs = require('fs');
    var path = require('path');
    const sharp = require('sharp')

    try {
        let compressedFiles = [];
        for (i in files) {
            let file = files[i];
            let buff = Buffer.from(file.data.split('base64,')[1], 'base64');
            fs.writeFileSync(uploadDir + file.name, buff, async (fileL) => {
            });

            let compressedFileName = file.name.split('.');
            if(['jpg','jpeg','png','gif','webp','svg'].includes(compressedFileName[compressedFileName.length-1].toLowerCase()) && ['','INSPECTION','REMEDIATION'].includes(category.toUpperCase())) {
                compressedFileName = file.name.split('.')[0]+'_pm_compressed.'+file.name.split('.')[1];
                try {
                    let info = await sharp(buff).resize(320, 340).toFile(uploadDir + compressedFileName)
                    compressedFiles.push({...file,data: '', name: compressedFileName, size: info.size})
                } catch(err) {
                    console.log(err);
                }
            }
        }
        files = [...files, ...compressedFiles]

        let resArray = new Array();
        resArray.errors = new Array();
        let rsOptionsArray = new Array();

        for (i in files) {
            let file = files[i];

            var options = {
                method: 'POST',
                uri: config.opsTrackerService.uploadUrl,
                formData: {
                    "meta_universalid": unid,
                    "CFD_JQU_SOURCECLASS": "C2VendorWorkOrderQuote",
                    "category": category || 'Inspection',
                    "description": file.description || '',
                    files: [{
                        value: fs.createReadStream(uploadDir + file.name),
                        options: {
                            filename: file.name,
                            filesize: file.size
                        }
                    }]
                },
                headers: {
                    "Authorization": config.app.authHeader,
                    "Accept": "application/json"
                }
            };
            rsOptionsArray.push(options);
        }

        let rsP = await Promise.all(rsOptionsArray.map(option => rp(option).then((body) => {
            resArray.push({ title: "OK", status: "Success", response: option.formData.files[0].options.filename + ' uploaded successfully.' });
        }).catch(err => {
            resArray.errors.push({ title: "Error", status: "Fail", response: option.formData.files[0].options.filename + ' was not uploaded.' })
        })));

        let output = {};
        output.response = resArray;
        return output.response;
    } catch (error) {
        return { error: error ? error : "Something went wrong." };
    }
    finally {
        try {
            fs.readdir(uploadDir, (err, retFiles) => {
                if (err) throw err;
                for (let i = 0; i < files.length; i++) {
                    fs.unlink(path.join(uploadDir + files[i].name), err => {
                        if (err) throw err;
                    });
                }
            });
        } catch (error) {
            return { title: "Error", status: 500, response: { message: "Error deleting temporary uploads." } };
        }
    }
}


module.exports = { attachFiles } 