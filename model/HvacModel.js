var HvacModel = function (hvacData) {
    let hvacsArray = []
    hvacData.map(res => {
        hvacsArray.push({ 
            "hvac_unit_id" : res.hvac_unit_id,
            "unit_size" : res.unit_size,
            "refrigerant" : res.refrigerant,
            "quantity" : res.quantity,
            "quantity_units" : res.quantity_units,
            "model" : res.model,
            "comments" : res.comments,
            "unit_type" : res.unit_type,
            "serial_no" : res.serial_number,
            "eco_installed" : res.eco_installed,
            "no_eco_reason" : res.no_eco_reason
        })
    })
    //values from query {
    //     "manufacturer": "Carrier",
    //     "install_date": "2020-07-06 00:00:00.000",
    //     "serial_number": "2020F36725",
    //     "economizer_type": null,
    //     "unit_type": "Fan Coil Unit (FCU)",
    //     "unit_size": "3.00",
    //     "model": "FB4CNP036000",
    //     "refrigerant": "R-410A",
    //     "serial_no": "2020F36725"
    // }
    return hvacsArray
}
module.exports = HvacModel;