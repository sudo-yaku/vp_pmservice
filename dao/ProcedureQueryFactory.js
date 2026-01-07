var ProcedureQueryMap = {
	'getPMRefTableData': 'select a.PM_TYPE_ID,a.EQUIPMENT_TYPE,a.PO_GROUP,a.SOURCE_SYSTEM,a.PM_TYPE_NAME,a.MMID, a.po_item_id,a.po_item_id as partent_item_id,a.manager_id ,b.PO_ITM_MAP_ID as child_pm_type_id,b.PO_DESCRIPTION, b.PO_TYPE_SUB_CATEGORY, b.po_item_id as child_item_id, a.SOURCE_SYSTEM, a.COST_CENTER, a.PROJECT_CODE from VENDORPM_TYPE_REF a left outer join VENDORPO_ITEMID_MAPPING b on a.PM_TYPE_ID = b.PO_TYPE_ID',
	'getPMListNames': 'select pm_list_name from vendorpm_list',
	'countRefName': 'select count(*) COUNT from vendorpm_list',
	'updateFuzeData':`update vendorpm_list SET FUZE_TRACKINGNUM=:FUZE_TRACKINGNUM,FUZE_REQUEST_ID=:FUZE_REQUEST_ID where PM_LIST_NAME=:PM_LIST_NAME`,
	'getPmFilterRef': 'select pmfilter.FILTER_NAME,pmfilter.FILTER_TYPE,pmfilter.FILTER_DEFAULT_VALUE,pmfilter.JSON_KEY,pmfilter.UI_MODULE , pmfilter.FILTER_SEQUENCE, pmtype.PM_TYPE_NAME from vendorpm_type_ref pmtype inner join VENDORPM_TYPE_FILTER_REF pmfilter on pmfilter.PM_TYPE_ID = pmtype.PM_TYPE_ID',
	'insertPmList':
		`DECLARE
			PM_LIST_ITEM VENDORPM_LIST_ITEM_TYP;
			PM_LIST VENDORPM_LIST_TYP;

			PM_LIST_ITEM_ARRAY VENDORPM_LIST_ITEM_TYP_ARR;
			PM_LIST_ARRAY VENDORPM_LIST_TYP_ARR;

			PM_LIST_ITEMCOUNT integer := 0;
			PM_LIST_COUNT integer := 0;
			
		BEGIN

			PM_LIST_ITEMCOUNT := :PM_LIST_ITEM_LENGTH;
			PM_LIST_COUNT := :PM_LIST_LENGTH;

			PM_LIST_ITEM_ARRAY := VENDORPM_LIST_ITEM_TYP_ARR();
			PM_LIST_ARRAY := VENDORPM_LIST_TYP_ARR();

			for idx in 1 .. PM_LIST_COUNT
			loop
				PM_LIST_ARRAY.extend;

				PM_LIST := VENDORPM_LIST_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
				
				PM_LIST.PM_LIST_NAME := :PM_LIST_NAME(idx);
				PM_LIST.PM_LIST_YEAR := :PM_LIST_YEAR(idx);
				PM_LIST.PM_TYPE := :PM_TYPE(idx);
				PM_LIST.FREQUENCY := :FREQUENCY(idx);
				PM_LIST.MARKET := :MARKET(idx);
				PM_LIST.SUB_MARKET := :SUB_MARKET(idx);
				PM_LIST.PM_GROUP := :PM_GROUP(idx);
				PM_LIST.PM_MANAGER := :PM_MANAGER(idx);
				PM_LIST.PM_MANAGER_ID := :PM_MANAGER_ID(idx);
				PM_LIST.LOCATION_TYPE := :LOCATION_TYPE(idx);
				PM_LIST.PS_ITEM_ID := :PS_ITEM_ID(idx);
				PM_LIST.BUYER := :BUYER(idx);
				PM_LIST.CREATER := :CREATER(idx);
				PM_LIST.APPROVER := :APPROVER(idx);
				PM_LIST.VENDOR_ID := :VENDOR_ID(idx);
				PM_LIST.VENDOR_NAME := :VENDOR_NAME(idx);
				PM_LIST.VENDOR_PSID := :VENDOR_PSID(idx);
				PM_LIST.PO_BU := :PO_BU(idx);
				PM_LIST.COST_CENTER := :COST_CENTER(idx);
				PM_LIST.PRODUCT_CD := :PRODUCT_CD(idx);
				PM_LIST.EXPENSE_PROJ_ID := :EXPENSE_PROJ_ID(idx);
				PM_LIST.PO_EMAIL_DISTRO := :PO_EMAIL_DISTRO(idx);
				PM_LIST.PO_NUM := :PO_NUM(idx);
				PM_LIST.PM_LIST_STATUS := :PM_LIST_STATUS(idx);
				PM_LIST.PS_POLL_IND := :PS_POLL_IND(idx);
				PM_LIST.NOTIFY_POTEAM := :NOTIFY_POTEAM(idx);
				PM_LIST.APPLY_PM_VENDOR := :APPLY_PM_VENDOR(idx);
				PM_LIST.PO_STATUS := :PO_STATUS(idx);
				PM_LIST.BUYER_ID := :BUYER_ID(idx);
				PM_LIST.EMP_ID := :EMP_ID(idx);
				PM_LIST.ENTERPRISE_ID := :ENTERPRISE_ID(idx);
				PM_LIST.createdBy_EID := :createdBy_EID(idx);
				PM_LIST.modifiedBy_EID := :modifiedBy_EID(idx);
				PM_LIST.MMID := :MMID(idx);
				PM_LIST.WBS_ELEMENT := :WBS_ELEMENT(idx);
				PM_LIST.PO_ENTERED_DATE := :PO_ENTERED_DATE(idx);
				PM_LIST.IS_COMPLETED := :IS_COMPLETED(idx);
				PM_LIST.IS_VENDOR_REQUESTED := :IS_VENDOR_REQUESTED(idx);
				PM_LIST.BUYER_EMAIL := :BUYER_EMAIL(idx);
				PM_LIST.MANAGER_EMAIL := :MANAGER_EMAIL(idx);
				PM_LIST.VENDOR_EMAIL := :VENDOR_EMAIL(idx);
				PM_LIST.CREATOR_EMAIL := :CREATOR_EMAIL(idx);
				PM_LIST.VENDOR_MDGID := :VENDOR_MDGID(idx);
				PM_LIST.COMPANY_CODE := :PM_COMPANY_CODE(idx);
				PM_LIST.IS_CREATED_BY_FE := :IS_CREATED_BY_FE(idx);
				PM_LIST.ASSOCIATED_TYPE_ID := :ASSOCIATED_TYPE_ID(idx);
				PM_LIST.PM_BATCH_SIZE := :batchesArray(idx);
				
				PM_LIST_ARRAY(idx) := PM_LIST;
			end loop;

			for idx1 in 1 .. PM_LIST_ITEMCOUNT
			loop
				PM_LIST_ITEM_ARRAY.extend;

				PM_LIST_ITEM := VENDORPM_LIST_ITEM_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null, null);

				PM_LIST_ITEM.PM_LOCATION_NAME:= :PM_LOCATION_NAME(idx1);
				PM_LIST_ITEM.PM_LOCATION_STATUS:= :PM_LOCATION_STATUS(idx1);
				PM_LIST_ITEM.PM_LOCATION_UNID:= :PM_LOCATION_UNID(idx1);
				PM_LIST_ITEM.PS_LOCATION_ID:= :PS_LOCATION_ID(idx1);
				PM_LIST_ITEM.LOCUS_ID:= :LOCUS_ID(idx1);
				PM_LIST_ITEM.MMID:= :ITEM_MMID(idx1);
				PM_LIST_ITEM.PM_EQUIPMENT_MAKER:= :PM_EQUIPMENT_MAKER(idx1);
                PM_LIST_ITEM.PM_LOCATION_ONAIR_DATE:= :PM_LOCATION_ONAIR_DATE(idx1);
				PM_LIST_ITEM.PM_LOCATION_CALLOUTZONE:= :PM_LOCATION_CALLOUTZONE(idx1);
				PM_LIST_ITEM.SWITCH_NAME:= :SWITCH_NAME(idx1);
				PM_LIST_ITEM.LOCATION_MANAGER:= :LOCATION_MANAGER(idx1);
				PM_LIST_ITEM.LOCATION_MANAGER_ID:= :LOCATION_MANAGER_ID(idx1);
				PM_LIST_ITEM.FIELDENGINEER:= :FIELDENGINEER(idx1);
				PM_LIST_ITEM.FIELDENGINEER_ID:= :FIELDENGINEER_ID(idx1);
				PM_LIST_ITEM.PM_COST:= :PM_COST(idx1);
				PM_LIST_ITEM.LOCATION_PRIORITY:= :LOCATION_PRIORITY(idx1);
				PM_LIST_ITEM.EQUIPMENT_STATUS:= :EQUIPMENT_STATUS(idx1);
				PM_LIST_ITEM.PM_ITEM_START_DATE:= :PM_ITEM_START_DATE(idx1);
				PM_LIST_ITEM.DEFAULT_DUEDATE:= :DEFAULT_DUEDATE(idx1);
				PM_LIST_ITEM.PM_INTERVAL:= :PM_INTERVAL(idx1);
				PM_LIST_ITEM.LAST_PM_COMPLETEDDATE:= :LAST_PM_COMPLETEDDATE(idx1);
				PM_LIST_ITEM.PM_ITEM_DUE_DATE:= :PM_ITEM_DUE_DATE(idx1);
				PM_LIST_ITEM.PM_ITEM_STATUS:= :PM_ITEM_STATUS(idx1);
				PM_LIST_ITEM.DEFAULT_PM_VENDOR_ID:= :DEFAULT_PM_VENDOR_ID(idx1);
				PM_LIST_ITEM.DEFAULT_PM_VENDOR_NAME:= :DEFAULT_PM_VENDOR_NAME(idx1);
				PM_LIST_ITEM.INCLUDED_IN_PMLIST:= :INCLUDED_IN_PMLIST(idx1);
				PM_LIST_ITEM.PO_ITEM_ID := :PO_ITEM_ID(idx1);
				PM_LIST_ITEM.MDG_ID:= :MDG_ID(idx1);
				PM_LIST_ITEM.DESCRIPTION := :DESCRIPTION(idx1);
				PM_LIST_ITEM.TOTAL_COST := :TOTAL_COST(idx1);
				PM_LIST_ITEM.SCHEDULED_DATE := :SCHEDULED_DATE(idx1);
				PM_LIST_ITEM.PO_ITEM_DESCRIPTION := :PO_ITEM_DESCRIPTION(idx1);
				PM_LIST_ITEM.EQUIPMENT_UNID := :EQUIPMENT_UNID(idx1);
				PM_LIST_ITEM.FIRE_ZONE_SECTOR := :FIRE_ZONE_SECTOR(idx1);
				PM_LIST_ITEM.INSPECTION_TYPE := :INSPECTION_TYPE(idx1);
				PM_LIST_ITEM.COMPANY_CODE := :COMPANY_CODE(idx1);
				
				PM_LIST_ITEM_ARRAY(idx1) := PM_LIST_ITEM;
			end loop;

			VENDORPM_TASK_CREATOR(PM_LIST_ARR => PM_LIST_ARRAY, PM_LIST_ITEM_ARR => PM_LIST_ITEM_ARRAY, RESULT_MSG => :RESULT_MSG);

	  	END;`,
		'getAllPMLists': `SELECT vp.MMID, vp.COMPANY_CODE, vp.VENDOR_MDGID,vp.ENTERPRISE_ID, vp.PM_LIST_NAME,vp.FUZE_REQUEST_ID || '/' ||vp.FUZE_TRACKINGNUM FUZE_REQUEST_ID,vp.PR_NUM,vp.FUZE_TRACKINGNUM,vp.WBS_ELEMENT,vp.S4_PO_NUM, vp.PM_LIST_ID, vp.FREQUENCY, vp.EXPENSE_PROJ_ID, vp.COST_CENTER, vp.PO_BU,vp.MANAGER, vp.MANAGER_ID, vp.PO_ENTERED_DATE, vp.PO_EMAIL_DISTRO, vp.BUYER, vp.PRODUCT_CD, vp.VENDOR_ID, vp.VENDOR_NAME, vp.PM_TYPE_ID, vp.PM_LIST_STATUS, vp. PO_STATUS, vp.S4_PO_STATUS,vp.UPDATE_PENDING, vp.PO_NUM, vp.PS_ITEM_ID, vp.PM_LIST_STATUS, vp.CREATER, vp.CREATED_DATE,vp.IS_CREATED_BY_FE, vp.PS_POLL_IND, vp.PM_LIST_STATUS, vp.APPLY_PM_VENDOR, vp.NOTIFY_POTEAM,vp.BUYER_ID,vp.EMP_ID, null PM_ATTACHMENTS_ID, null PM_FILE_NAME, null PM_FILE_CATEGORY,
		  null PM_FILE_TYPE,vp.ASSOCIATED_TYPE_ID, vp.VENDOR_EMAIL, vp.IS_COMPLETED, vp.IS_VENDOR_REQUESTED, vp.PM_GROUP, vp.BUYER_EMAIL, vp.MANAGER_EMAIL, vp.CART_ID, vp.ORDER_STATUS, vp.ESA_ORDER_NUM, vp.ESA_ERROR, vp.USER_ACTION
		   FROM VENDORPM_LIST vp
WHERE UPPER(vp.SUB_MARKET)=:subMarket and vp.PM_LIST_YEAR=:year`,
	'getSiteCompletionDate': `select count(*) as SITES_COUNT,PM_LIST_ID ,min(PM_ITEM_COMPLETED_DATE) as PM_ITEM_COMPLETED_DATE,null as FIELDENGINEER_ID, null as FIELDENGINEER FROM ( SELECT vps.PM_LIST_ID, vpi.PM_ITEM_STATUS,vps.PM_ITEM_COMPLETED_DATE, vpi.FIELDENGINEER_ID,vpi.FIELDENGINEER, vps.PM_ITEM_STATUS as PM_ITEM_STATUS_PS FROM VENDORPM_LIST_ITEM_PS vps LEFT JOIN VENDORPM_LIST_ITEM_IOP vpi ON (vps.PM_ITEM_UNID  = vpi.PM_LOCATION_UNID and ((vps.PM_LIST_ITEM_UUID=vpi.PM_LIST_ITEM_UUID) OR ( vpi.PM_LIST_ITEM_UUID   IS NULL AND vps.PM_LIST_ITEM_UUID IS NULL ))) WHERE vps.PM_LIST_ID = vpi.PM_LIST_ID AND vps.PM_LIST_ID IN (`,
	'getAllPMListItems': `SELECT  null "PM_EQUIPMENTS_COUNT",'' "EQUIPMENT_UNIT_SIZE",'' "SITE_TYPE",null "LAST_COMPLETED_DATE",PM_LIST_ITEM_ID, PM_LIST_ID, SUBSTR(PM_LOCATION_NAME, INSTR(PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME, SUBSTR(PM_LOCATION_NAME,0,INSTR(PM_LOCATION_NAME, '^')-1) PM_SITE_ID, PM_LOCATION_STATUS, PM_LOCATION_UNID, PS_LOCATION_ID, PM_LOCATIONGRP, SWITCH_NAME, LOCATION_MANAGER, FIELDENGINEER, PM_COST, PM_ITEM_START_DATE, PM_ITEM_DUE_DATE, PM_ITEM_STATUS, PM_ITEM_COMPLETED_DATE, COMPLETED_BY, DEFAULT_PM_VENDOR_ID, DEFAULT_PM_VENDOR_NAME, INCLUDED_IN_PMLIST, LAST_UPDATED_BY, LAST_UPDATED_DATE, LOCATION_MANAGER_ID, FIELDENGINEER_ID, PM_EQUIPMENT_MAKER, PM_LOCATION_ONAIR_DATE, LOCATION_PRIORITY, EQUIPMENT_STATUS, PM_ITEM_ACTION, PM_LOCATION_CALLOUTZONE,DESCRIPTION,SCHEDULED_DATE, TOTAL_COST,PO_ITEM_DESCRIPTION, PO_ITEM_ID,EQUIPMENT_UNID,FIRE_ZONE_SECTOR,INSPECTION_TYPE,MDG_ID,LOCUS_ID,COMPANY_CODE,MMID FROM VENDORPM_LIST_ITEM_IOP WHERE  PM_LIST_ID IN (`,
	'getAllPMListItemsWithLastCompletedDate': `select a.*,b.LAST_COMPLETED_DATE from 
		(SELECT  null "PM_EQUIPMENTS_COUNT",'' "EQUIPMENT_UNIT_SIZE",'' "SITE_TYPE",PM_LIST_ITEM_ID, PM_LIST_ID, 
		SUBSTR(PM_LOCATION_NAME, INSTR(PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME, SUBSTR(PM_LOCATION_NAME,0,INSTR(PM_LOCATION_NAME, '^')-1) PM_SITE_ID, PM_LOCATION_STATUS, PM_LOCATION_UNID, PS_LOCATION_ID,
		PM_LOCATIONGRP, SWITCH_NAME, LOCATION_MANAGER, FIELDENGINEER,COMPANY_CODE,MDG_ID, PM_COST, PM_ITEM_START_DATE, PM_ITEM_DUE_DATE, PM_ITEM_STATUS, PM_ITEM_COMPLETED_DATE, COMPLETED_BY, DEFAULT_PM_VENDOR_ID,
		DEFAULT_PM_VENDOR_NAME, INCLUDED_IN_PMLIST, LAST_UPDATED_BY, LAST_UPDATED_DATE, LOCATION_MANAGER_ID, FIELDENGINEER_ID, PM_EQUIPMENT_MAKER, PM_LOCATION_ONAIR_DATE, LOCATION_PRIORITY,LINE_NUMBER LINE,
		EQUIPMENT_STATUS, PM_ITEM_ACTION, PM_LOCATION_CALLOUTZONE,DESCRIPTION,SCHEDULED_DATE, TOTAL_COST,PO_ITEM_DESCRIPTION, PO_ITEM_ID,EQUIPMENT_UNID,FIRE_ZONE_SECTOR,INSPECTION_TYPE FROM 
		VENDORPM_LIST_ITEM_IOP WHERE PM_LIST_ID IN (`,
	'getAllPMListItemsFromPS': `SELECT  null "PM_EQUIPMENTS_COUNT",'' "EQUIPMENT_UNIT_SIZE",'' "SITE_TYPE",null "LAST_COMPLETED_DATE", vps.PM_LIST_ID, vps.PM_ITEM_COMPLETED_DATE,vps.COMPLETED_BY,vps.INVOICINGOOS,vps.RECEIVED_QTY, vpi.PM_LIST_ITEM_ID,vpi.PO_ITEM_ID,vpi.SCHEDULED_DATE,vpi.DESCRIPTION, vps.PM_LIST_ITEM_ID PM_LIST_ITEM_ID_PS, vpi.SWITCH_NAME, SUBSTR(vpi.PM_LOCATION_NAME, INSTR(vpi.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME, SUBSTR(vpi.PM_LOCATION_NAME,0,INSTR(vpi.PM_LOCATION_NAME, '^')-1) PM_SITE_ID, vpi.PS_LOCATION_ID, vpi.PM_LOCATION_UNID,vpi.MDG_ID, vpi.PM_ITEM_STATUS, vpi.PM_EQUIPMENT_MAKER, vpi.PM_LOCATION_STATUS AS PM_LOCATION_STATUS, vpi.FIELDENGINEER, vpi.LOCATION_PRIORITY, vpi.EQUIPMENT_STATUS, vpi.PM_COST, vps.LINE, vps.SCHEDULE, vps.LINE_SCH_MATCH_STATUS, vpi.PM_ITEM_DUE_DATE,vpi.PO_ITEM_DESCRIPTION,vpi.COMPANY_CODE, vps.PM_ITEM_START_DATE FROM VENDORPM_LIST_ITEM_PS vps LEFT JOIN VENDORPM_LIST_ITEM_IOP vpi ON (vps.PM_ITEM_UNID  = vpi.PM_LOCATION_UNID and ((vps.PM_LIST_ITEM_UUID=vpi.PM_LIST_ITEM_UUID) OR ( vpi.PM_LIST_ITEM_UUID   IS NULL AND vps.PM_LIST_ITEM_UUID IS NULL ))) WHERE vps.PM_LIST_ID = vpi.PM_LIST_ID AND vps.PM_LIST_ID in (`,
	'getAllPMListItemsFromPSbyUnid': `SELECT vp.pm_list_id,vp.po_num,vp.pm_list_name,vp.ps_item_id,vp.FREQUENCY,SUBSTR(vps.PM_LOCATION_NAME, INSTR(vps.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME,SUBSTR(vps.PM_LOCATION_NAME,0,INSTR(vps.PM_LOCATION_NAME, '^')-1) PM_SITE_ID, vpl.SWITCH_NAME,vps.PM_LIST_ITEM_ID,vps.pm_item_status,vps.pm_item_unid,vps.PM_ITEM_START_DATE,vps.PM_ITEM_DUE_DATE,vps.PRICE,vpl.DESCRIPTION,vpl.SCHEDULED_DATE,vpl.TOTAL_COST,vpl.PO_ITEM_ID,vps.PM_ITEM_COMPLETED_DATE from vendorpm_list vp,vendorpm_list_item_iop vpl, vendorpm_list_item_ps vps where vp.pm_list_id=vps.pm_list_id and vp.pm_list_id=vpl.pm_list_id and vpl.PM_LOCATION_UNID=vps.PM_ITEM_UNID and ((vps.PM_LIST_ITEM_UUID=vpl.PM_LIST_ITEM_UUID) OR ( vpl.PM_LIST_ITEM_UUID   IS NULL AND vps.PM_LIST_ITEM_UUID IS NULL )) and vps.PM_ITEM_UNID in (`,
	'updatePmListAndItems': `DECLARE
			PM_LIST_ITEMCOUNT integer := 0;
			PM_LIST_COUNT integer := 0;

			PM_LIST_ITEM VENDORPM_LIST_ITEM_UPD_TYP;
			PM_LIST VENDORPM_LIST_UPD_TYP;

			PM_LIST_ITEM_ARRAY VENDORPM_LIST_ITEM_UPD_TYP_ARR;
			PM_LIST_ARRAY VENDORPM_LIST_UPD_TYP_ARR;

			PM_UPDATE_SCENARIO varchar2(20) := NULL;
			
		BEGIN
			PM_LIST_ITEM_ARRAY := VENDORPM_LIST_ITEM_UPD_TYP_ARR();
			PM_LIST_ARRAY := VENDORPM_LIST_UPD_TYP_ARR();
			PM_LIST_ITEMCOUNT := :PM_LIST_ITEM_LENGTH;
			PM_LIST_COUNT := :PM_LIST_LENGTH;

			for idx in 1 .. PM_LIST_COUNT
			loop
				PM_LIST_ARRAY.extend;

				PM_LIST := VENDORPM_LIST_UPD_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
				
				PM_LIST.PM_LIST_ID := :PM_LIST_ID(idx);
				PM_LIST.PS_POLL_IND := :PS_POLL_IND(idx);
				PM_LIST.PM_LIST_STATUS := :PM_LIST_STATUS(idx);
				PM_LIST.PO_STATUS := :PO_STATUS(idx);
				PM_LIST.PO_NUM := :PO_NUM(idx);
				PM_LIST.BUYER := :BUYER(idx);
				PM_LIST.BUYER_ID := :BUYER_ID(idx);
				PM_LIST.EMP_ID := :EMP_ID(idx);
				PM_LIST.ENTERPRISE_ID := :ENTERPRISE_ID(idx);
				PM_LIST.modifiedBy_EID :=:modifiedBy_EID(idx);
				PM_LIST.LAST_UPDATED_BY := :LAST_UPDATED_BY_INLIST(idx);
				PM_LIST.NOTIFY_POTEAM := :NOTIFY_POTEAM(idx);
				PM_LIST.PRODUCT_CODE := :PRODUCT_CODE(idx);
				PM_LIST.APPLY_PM_VENDOR := :APPLY_PM_VENDOR(idx);
				PM_LIST.BUYER_EMAIL := :BUYER_EMAIL(idx);
				PM_LIST.EXPENSE_PROJ_ID := :EXPENSE_PROJ_ID(idx);
				PM_LIST.WBS_ELEMENT := :WBS_ELEMENT(idx);
				PM_LIST.PO_BU := :PO_BU(idx);
				PM_LIST.PO_EMAIL_DISTRO := :PO_EMAIL_DISTRO(idx);
				PM_LIST.PM_ITEM_DUE_DATE := :PM_LIST_ITEM_DUE_DATE(idx);
				PM_LIST.PM_LIST_NAME := :PM_LIST_NAME(idx);
				PM_LIST.HOLIDAYS := :HOLIDAYS(idx);
				
				PM_LIST_ARRAY(idx) := PM_LIST;
			end loop;

			for idx1 in 1 .. PM_LIST_ITEMCOUNT
			loop
				PM_LIST_ITEM_ARRAY.extend;

				PM_LIST_ITEM := VENDORPM_LIST_ITEM_UPD_TYP(null,null,null,null,null,null,null,null,null,null,null);
				
				PM_LIST_ITEM.PM_LIST_ITEM_ID := :PM_LIST_ITEM_ID(idx1);
				PM_LIST_ITEM.PM_LIST_ID := :PM_LIST_ID_FORITEMS(idx1);
				PM_LIST_ITEM.PM_COST := :PM_COST(idx1);
				PM_LIST_ITEM.VERIZON_FEEDBACK := :VERIZON_FEEDBACK(idx1);
				PM_LIST_ITEM.PM_ITEM_ACTION := :PM_ITEM_ACTION(idx1);
				PM_LIST_ITEM.PM_ITEM_STATUS := :PM_ITEM_STATUS(idx1);
				PM_LIST_ITEM.PM_ITEM_DUE_DATE := :PM_ITEM_DUE_DATE(idx1);
				PM_LIST_ITEM.INCLUDED_IN_PMLIST := :INCLUDED_IN_PMLIST(idx1);
				PM_LIST_ITEM.LAST_UPDATED_BY := :LAST_UPDATED_BY(idx1);
				PM_LIST_ITEM.SCHEDULED_DATE := :PM_ITEM_SCHEDULED_DATE(idx1);
				PM_LIST_ITEM.INSPECTION_TYPE := :INSPECTION_TYPE(idx1);
				
				PM_LIST_ITEM_ARRAY(idx1) := PM_LIST_ITEM;
			end loop;

			VENDORPM_TASK_UPDATOR(PM_LIST_ARR => PM_LIST_ARRAY, PM_LIST_ITEM_ARR => PM_LIST_ITEM_ARRAY, PM_UPD_SCENARIO => PM_UPDATE_SCENARIO,RESULT_MSG => :RESULT_MSG);
 	  
	  	END;`,
	'updateSiteInfoData': `DECLARE
			SITE_DATA_COUNT integer := 0;

			SITE_DATA SITE_EQUIP_INFO_UPD_TYP;

			SITE_DATA_ARRAY SITE_EQUIP_INFO_UPD_TYP_ARR;
			
		BEGIN
			SITE_DATA_ARRAY := SITE_EQUIP_INFO_UPD_TYP_ARR();

			SITE_DATA_COUNT := :SITE_DATA_LENGTH;

			for idx2 in 1 .. SITE_DATA_COUNT
			loop
				SITE_DATA_ARRAY.extend;

				SITE_DATA := SITE_EQUIP_INFO_UPD_TYP(null,null,null,null,null);
				
				SITE_DATA.SITE_UNID := :SITE_UNID(idx2);
				SITE_DATA.EQUIPMENT_UNID := :EQUIPMENT_UNID(idx2);
				SITE_DATA.EQUIPMENT_ATTR_NAME := :EQUIPMENT_ATTR_NAME(idx2);
				SITE_DATA.EQUIPMENT_ATTR_VALUE := :EQUIPMENT_ATTR_VALUE(idx2);
				SITE_DATA.LAST_UPDATED_BY := :LAST_UPDATED_BY_SITE_INFO(idx2);
				
				SITE_DATA_ARRAY(idx2) := SITE_DATA;
			end loop;
		
		:RESULT_MSG := VPM_BULK_PM_CREATOR.UPDATE_SITE_EQUIPMENT_INFO (SITE_DATA_ARRAY);
 	  
	  	END;`,
	'triggerAutoAcceptFlow': `DECLARE
		BEGIN
			VENDORPO_BULK_ACCEPT(RESULT_MSG => :RESULT_MSG);
	  	END;`,
	'deletePMlistID': `select vpl.PM_LIST_STATUS, vpa.ASSOCIATED_PM_LISTS, vpa.PM_LIST_ID,vpa.PM_ATTACHMENTS_ID from VENDORPM_LIST vpl LEFT OUTER JOIN VENDORPM_ATTACHMENTS vpa on (;
					  update VENDORPM_ATTACHMENTS set ASSOCIATED_PM_LISTS=:newAssociatedList, PM_LIST_ID=:newListID where ASSOCIATED_PM_LISTS like (CONCAT((CONCAT('%|^',:itemId)),'|^%'));
					  Delete from VENDORPM_ATTACHMENTS where ASSOCIATED_PM_LISTS like (CONCAT((CONCAT('%|^',:itemId)),'|^%'));
					  Delete from VENDORPM_LIST_ITEM_IOP where PM_LIST_ID in (;
					  DELETE FROM VENDORPM_PIN_AUTHORIZE WHERE PM_LIST_ID in (;
					  Delete from VENDORPM_ATTACHMENTS where PM_LIST_ID in (;
					  delete from VENDORPM_LIST where PM_LIST_ID in (`,
	'getAssociatedSitesToAddNewSites': `SELECT vpi.LINE_NUMBER as LINE, vp.PM_LIST_NAME, vp.PM_LIST_ID, vp.PO_NUM, vp.PO_STATUS, vp.PM_LIST_STATUS, vp.S4_PO_STATUS, vp.MANAGER_ID,vpi.company_code, vpi.PM_LIST_ITEM_ID, SUBSTR(vpi.PM_LOCATION_NAME, INSTR(vpi.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME, SUBSTR(vpi.PM_LOCATION_NAME,0,INSTR(vpi.PM_LOCATION_NAME, '^')-1) PM_SITE_ID,vpi.PM_LOCATION_UNID,vpi.MDG_ID, vpi.PS_LOCATION_ID, vpi.INCLUDED_IN_PMLIST, vpi.PM_LOCATION_STATUS, vpi.PM_ITEM_STATUS,vpi.LOCATION_MANAGER, vpi.LOCATION_MANAGER_ID,vpi.FIELDENGINEER,vpi.FIELDENGINEER_ID,vpi.DEFAULT_PM_VENDOR_ID,vpi.DEFAULT_PM_VENDOR_NAME,vpi.PM_EQUIPMENT_MAKER,vpi.SWITCH_NAME,vpi.PM_LOCATION_CALLOUTZONE,vpi.LOCATION_PRIORITY,vpi.PM_LOCATION_ONAIR_DATE FROM vendorpm_list vp, VENDORPM_LIST_ITEM_IOP vpi WHERE vp.PM_LIST_ID =vpi.PM_LIST_ID
        AND UPPER(vp.MARKET) =:market AND UPPER(vp.SUB_MARKET)=:subMarket AND vp.VENDOR_ID=:vendorId AND vp.FREQUENCY= :frequency AND vp.PM_LIST_YEAR=:year AND vp.PM_TYPE_ID=:typeId and lower(vp.manager_id)=:mgrId`,
	'getPMListItemsForPendingWorkOrderSites': `SELECT vpi.pm_list_id,SUBSTR(vpi.PM_LOCATION_NAME, INSTR(vpi.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME, SUBSTR(vpi.PM_LOCATION_NAME,0,INSTR(vpi.PM_LOCATION_NAME, '^')-1) PM_SITE_ID, vpi.PM_LOCATION_UNID,vpi.PM_ITEM_STATUS FROM VENDORPM_LIST_ITEM_IOP vpi, VENDORPM_LIST vp WHERE vp.PM_LIST_ID =vpi.PM_LIST_ID AND vp.vendor_id =:vendorId AND vp.PO_NUM is not null AND vpi.PM_ITEM_STATUS ='PENDING'`,
	'getStatusCountForPMListItemsInIOP': 'SELECT COUNT(PM_LIST_ID) STATUS_COUNT,INCLUDED_IN_PMLIST,PM_LIST_ID FROM VENDORPM_LIST_ITEM_IOP WHERE PM_LIST_ID IN (',
	'getPMListsForVP': `SELECT vl.PM_LIST_ID,vl.is_completed,vl.is_vendor_requested,vl.MANAGER,vl.MANAGER_ID,vl.manager_email,vl.vendor_email,vl.buyer_email,vl.PO_NUM,vl.PO_STATUS,vl.S4_PO_STATUS,vl.PM_LIST_NAME,vl.BUYER, vl.BUYER_ID,vr.PM_TYPE_ID,vr.PM_TYPE_NAME,vl.FREQUENCY,vl.VENDOR_MDGID,vl.VENDOR_ID,vl.PM_LIST_STATUS,vl.S4_PO_NUM FROM VENDORPM_LIST vl, VENDORPM_TYPE_REF vr WHERE vl.PS_ITEM_ID=vr.PO_ITEM_ID AND vr.PM_LOCATION_TYPE='SITE' and vl.PM_TYPE_ID=vr.PM_TYPE_ID AND vl.VENDOR_ID =:0 AND vl.pm_list_year = :1 and UPPER(vl.PM_LIST_STATUS) NOT IN ('IN PROGRESS') and ( (vl.PO_NUM IS NOT NULL  AND upper(vl.po_status) NOT IN ('PENDING APPROVAL','CANCELLED', 'REJECTED')) or UPPER(vl.PM_LIST_STATUS) like 'DRAFT_DD' or UPPER(vl.IS_VENDOR_REQUESTED)='Y') `,
	'getPMPdfDate': `SELECT * FROM PM_CLOSE_OUT_VIEW`,
	'updateAttachmentId': `update vendorpm_attachments set pm_list_id=:pmListId, ASSOCIATED_PM_LISTS=:ascPMListId where PM_ATTACHMENTS_ID= :attachmentId`,
	'archivePMlist': `update vendorpm_list set pm_list_status='ARCHIVED' where pm_list_id=:pmListId`,
	'getExistingPMlistItemsToCreatePMlist': `SELECT vl.PO_STATUS,vl.S4_PO_STATUS,vl.PM_LIST_NAME,vl.BUYER, vl.BUYER_ID,vl.PS_ITEM_ID,vl.SUB_MARKET,vl.po_num,vl.MANAGER_ID,vl.MANAGER,vl.BUYER_EMAIL,vl.MANAGER_EMAIL,vpr.PM_ITEM_RESULT_ID,vps.pm_list_item_id "PM_LIST_ITEM_ID_PS",vpi.*,vl.po_num,vpr.pm_template_id,vpr.PM_TMPLT_ATTR_NEW_VALUE_SENT, vpr.PM_TMPLT_ATTR_ID, vpr.PM_TMPLT_ATTR_NAME,vpr.PM_TMPLT_ATTR_OLD_VALUE, vpr.PM_TMPLT_ATTR_NEW_VALUE,vtar.PM_TMPLT_ATTR_FLD_LBLMAP, vtar.IS_MANDATORY, vtar.PM_TMPLT_ATTR_FLD_TYPE 
FROM VENDORPM_LIST_ITEM_RESULT vpr, VENDORPM_TMPLT_ATTR_REF vtar, VENDORPM_TEMPLATE_REF vtr , vendorpm_list vl, VENDORPM_LIST_ITEM_IOP vpi, VENDORPM_LIST_ITEM_PS vps
WHERE  vtar.PM_TMPLT_ATTR_ID = vpr.PM_TMPLT_ATTR_ID AND vpi.PM_LIST_ID=vps.PM_LIST_ID and vpr.PM_LIST_ITEM_ID=vps.PM_LIST_ITEM_ID and vpi
.PM_LOCATION_UNID=vps.PM_ITEM_UNID and ((vps.PM_LIST_ITEM_UUID=vpi.PM_LIST_ITEM_UUID) OR ( vps.PM_LIST_ITEM_UUID   IS NULL AND vpi.PM_LIST_ITEM_UUID IS NULL )) and vpi.pm_list_id=vps.pm_list_id and
((vtar.PM_TMPLT_ATTR_ID in (4,38,39) and vtar.PM_TYPE_ID =2) or (vtar.PM_TMPLT_ATTR_ID in (8,21,22,27,28, 29) and vtar.PM_TYPE_ID =1)) and vtar.PM_TMPLT_ATTR_NAME=vpr.PM_TMPLT_ATTR_NAME and vl.pm_list_id=vpr.pm_list_id
AND vtr.PM_TEMPLATE_ID=vpr.PM_TEMPLATE_ID and vtar.PM_TYPE_ID=vtr.PM_TYPE_ID and vps.PM_ITEM_STATUS in ('COMPLETED','RECEIVED','INVOICED','CLOSED') and vl.VENDOR_ID=:vendorId`,
	'getPMlistItemsToUpdateVP': `
	SELECT
		viop.pm_list_item_id,
		viop.pm_list_id,
		vp.po_num,
		vp.pm_list_name,
		st.site_unid,
		vp.ps_item_id,
		st.site_county,
		st.site_city,
		viop.po_item_id,
		viop.po_item_description,
		substr(viop.pm_location_name,
			   instr(viop.pm_location_name, '^') + 1) pm_location_name,
		substr(viop.pm_location_name,
			   0,
			   instr(viop.pm_location_name, '^') - 1) pm_site_id,
		viop.pm_location_status,
		viop.pm_location_unid,
		viop.ps_location_id,
		viop.pm_locationgrp,
		viop.switch_name,
		viop.location_manager,
		viop.fieldengineer,
		viop.pm_cost,
		viop.pm_item_start_date,
		viop.pm_item_due_date,
		viop.pm_item_status,
		viop.pm_item_completed_date,
		viop.completed_by,
		viop.default_pm_vendor_id,
		viop.default_pm_vendor_name,
		viop.included_in_pmlist,
		viop.last_updated_by,
		viop.last_updated_date,
		viop.location_manager_id,
		viop.fieldengineer_id,
		viop.pm_equipment_maker,
		viop.pm_location_onair_date,
		viop.location_priority,
		viop.equipment_status,
		viop.pm_item_action,
		viop.pm_location_calloutzone,
		viop.description,
		viop.scheduled_date,
		viop.fire_zone_sector,
		viop.inspection_type,
		viop.equipment_unid,
		viop.total_cost,
		viop.LINE_NUMBER,
		viop.mdg_id
	FROM
		vendorpm_list_item_iop    viop,
		site_info_tbl             st,
		vendorpm_list             vp
	WHERE
			included_in_pmlist = 'Y'
		AND pm_item_status IN ( 'DRAFT', 'PENDING' )
		AND viop.pm_location_unid = st.site_unid
		AND viop.pm_list_id = vp.pm_list_id
		AND viop.pm_list_id IN (`,
	'getStatusCountForPMListItems': `SELECT COUNT(PM_LIST_ID) STATUS_COUNT,PM_ITEM_STATUS,PM_LIST_ID FROM VENDORPM_LIST_ITEM_IOP WHERE PM_LIST_ID IN (`,
	'getStatusCountForAllPMlists': `SELECT COUNT(vpi.PM_LIST_ID) STATUS_COUNT, vpi.PM_ITEM_STATUS, vpi.PM_LIST_ID FROM  VENDORPM_LIST_ITEM_IOP vpi, vendorpm_list vp  WHERE vp.PM_LIST_ID = vpi.PM_LIST_ID and vp.po_num is not null and vpi.included_in_pmList='Y' AND vpi.PM_LIST_ID  IN (`,
	'getPMListsWithNoPO#': `select PM_LIST_ID,PM_LIST_NAME,VENDOR_ID,VENDOR_PSID,VENDOR_NAME,PO_BU,EXPENSE_PROJ_ID from VENDORPM_LIST where PO_NUM is null and PM_LIST_STATUS='IN PROGRESS'`,
	'getPmListWithVendorId':`SELECT
vp.sub_market Submarket,
    vp.po_num PO_NUM,
    vp.pm_list_name PM_LIST_NAME,
    vp.MANAGER MANAGER,
    vp.BUYER BUYER,
    vptr.PM_TYPE_NAME PM_TYPE,
    vpi.PS_LOCATION_ID Peoplesoft_location_Id,
    vp.vendor_mdgid VENDOR_MDGID,
    vp.vendor_id VENDOR_ID,
    vp.pm_list_status PM_LIST_STATUS,
    vp.PO_STATUS PO_STATUS,
    SUBSTR(vpi.PM_LOCATION_NAME, INSTR(vpi.PM_LOCATION_NAME, '^')+1) AS SITE_NAME,
	SUBSTR(vpi.PM_LOCATION_NAME, 1, INSTR(vpi.PM_LOCATION_NAME, '^')-1) AS SITEID,
    vpi.mdg_id MDGLC,
    vpi.pm_cost COST,
    vpi.line_number LINE,
    vpi.pm_item_status LINE_STATUS,
    vpi.pm_item_due_date DUE_DATE,
    vpi.pm_item_completed_date COMPLETED_DATE,
    vpi.completed_by COMPLETED_BY,
	vps.INVOICINGOOS
FROM
    vendorpm_list          vp,
    vendorpm_list_item_iop vpi,
    vendorpm_type_ref vptr,
	vendorpm_list_item_ps vps
WHERE
        vp.pm_list_id = vpi.pm_list_id 
        AND vp.pm_type_id = vptr.PM_TYPE_ID
	AND vpi.pm_List_id=vps.pm_List_id and  vpi.PM_LOCATION_UNID=vps.PM_ITEM_UNID 
    AND vpi.included_in_pmlist = 'Y'
    AND vp.pm_list_year = :year
    AND vp.VENDOR_MDGID =:vendorId
    AND vp.is_vendor_requested='Y'
    UNION
   SELECT
    vp1.sub_market Submarket,
    vp1.po_num PO_NUM,
    vp1.pm_list_name PM_LIST_NAME,
    vp1.MANAGER MANAGER,
    vp1.BUYER BUYER,
    vptrr.PM_TYPE_NAME PM_TYPE,
    vpi1.PS_LOCATION_ID Peoplesoft_location_Id,
    vp1.vendor_mdgid VENDOR_MDGID,
    vp1.vendor_id VENDOR_ID,
    vp1.pm_list_status PM_LIST_STATUS,
    vp1.PO_STATUS PO_STATUS,
    SUBSTR(vpi1.PM_LOCATION_NAME, INSTR(vpi1.PM_LOCATION_NAME, '^')+1) AS SITE_NAME,
	SUBSTR(vpi1.PM_LOCATION_NAME, 1, INSTR(vpi1.PM_LOCATION_NAME, '^')-1) AS SITEID,
    vpi1.mdg_id MDGLC,
    vpi1.pm_cost COST,
    vpi1.line_number LINE,
    vpi1.pm_item_status LINE_STATUS,
    vpi1.pm_item_due_date DUE_DATE,
    vpi1.pm_item_completed_date COMPLETED_DATE,
    vpi1.completed_by COMPLETED_BY,
	vps1.INVOICINGOOS
FROM
    vendorpm_list          vp1,
    vendorpm_list_item_iop vpi1,
    vendorpm_type_ref vptrr,
	vendorpm_list_item_ps vps1
WHERE
        vp1.pm_list_id = vpi1.pm_list_id
        AND vp1.pm_type_id = vptrr.PM_TYPE_ID
		and vpi1.pm_List_id=vps1.pm_List_id and  vpi1.PM_LOCATION_UNID=vps1.PM_ITEM_UNID 
    AND vpi1.included_in_pmlist = 'Y'
    AND vp1.pm_list_year = :year
    AND vp1.VENDOR_MDGID =:vendorId
    AND vp1.PO_NUM IS NOT NULL
    AND vp1.PO_STATUS IN ('PO Released', 'Pending PO Approval', 'Closed')
    AND vp1.is_vendor_requested='N'`,
	'getAllPMListItemsForVP': `SELECT a.*, b.DESCRIPTION,b.PO_ITEM_DESCRIPTION, b.TOTAL_COST, b.MMID, b.PO_ITEM_ID, b.LINE_NUMBER, b.LINE_ID, b.SCHEDULED_DATE FROM ( SELECT 
		vps.PM_LIST_ITEM_ID, vps.PM_LIST_ID, SUBSTR(vps.PM_LOCATION_NAME, INSTR(vps.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME,SUBSTR(vps.PM_LOCATION_NAME,0, INSTR(vps.PM_LOCATION_NAME, '^') -1) SITE_ID, vps.PS_LOCATION_ID, vps.MDG_ID, vps.PM_ITEM_UNID, vps.PM_COST, vps.PRICE, vps.LINE,vps.PM_LIST_ITEM_UUID, vps.SCHEDULE, vps.ITEM_LINE_STATUS, vps.LINE_SCH_MATCH_STATUS, vps.LINE_RECV_STATUS, vps.PM_ITEM_START_DATE, vps.PM_ITEM_DUE_DATE, vps.PM_ITEM_STATUS, vps.PM_ITEM_COMPLETED_DATE, vps.COMPLETED_BY, vps.UPDATE_ACTION, vps.LAST_UPDATED_BY, vps.LAST_UPDATED_DATE,vps.INVOICINGOOS,
		vtr.PM_TMPLT_ATTR_NEW_VALUE as comments FROM vendorpm_list_item_ps vps LEFT OUTER JOIN VENDORPM_LIST_ITEM_RESULT vtr ON vtr.PM_LIST_ITEM_ID=vps.PM_LIST_ITEM_ID AND vtr.PM_TMPLT_ATTR_NAME='Comments' ) a INNER JOIN VENDORPM_LIST_ITEM_IOP b ON (a.PM_ITEM_UNID = b.PM_LOCATION_UNID and ((a.PM_LIST_ITEM_UUID=b.PM_LIST_ITEM_UUID) OR ( a.PM_LIST_ITEM_UUID   IS NULL AND b.PM_LIST_ITEM_UUID IS NULL ))) WHERE a.pm_list_id = b.pm_list_id and a.PM_LIST_ID IN (`,
			'getAllPMListItemsForVPSearch': `select vall.* from (select vgrp.*,viop.DESCRIPTION, viop.PO_ITEM_ID,viop.EQUIPMENT_UNID ,viop.INSPECTION_TYPE,viop.FIRE_ZONE_SECTOR, vgrp.PM_TMPLT_ATTR_NEW_VALUE as "COMMENTS",si.SITE_LONGITITUDE,si.site_latitude,si.SITE_COUNTY from (select vpj.*, vtr.PM_TMPLT_ATTR_NEW_VALUE  from
		(SELECT
			vps.PM_LIST_ITEM_ID, vps.PM_LIST_ID, SUBSTR(vps.PM_LOCATION_NAME, INSTR(vps.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME,SUBSTR(vps.PM_LOCATION_NAME,0, INSTR(vps.PM_LOCATION_NAME, '^') -1) SITE_ID, vps.PS_LOCATION_ID, vps.MDG_ID, vps.PM_ITEM_UNID, vps.PM_COST, 0 "PRICE", vps.LINE "LINE",vps.SCHEDULE "SCHEDULE",'' "ITEM_LINE_STATUS", '' "LINE_SCH_MATCH_STATUS",'' "LINE_RECV_STATUS", vps.PM_ITEM_START_DATE, vps.PM_ITEM_DUE_DATE,vps.PM_ITEM_STATUS, null "PM_ITEM_COMPLETED_DATE",  vps.COMPLETED_BY,'' "UPDATE_ACTION", vps.LAST_UPDATED_BY,vps.LAST_UPDATED_DATE,
		   vp.PO_NUM, vp.PM_TYPE_NAME, vp.PS_ITEM_ID,vps.PM_LIST_ITEM_UUID, vp.PM_LIST_NAME,vp.is_vendor_requested, vp.is_completed, vp.pm_list_status FROM 
		   vendorpm_list_item_ps vps  LEFT OUTER JOIN
		  (SELECT vl.*,vr.PM_TYPE_NAME FROM VENDORPM_LIST vl, VENDORPM_TYPE_REF vr WHERE vl.PM_TYPE_ID=vr.PM_TYPE_ID and vl.po_num is not null)
		 vp  ON vp.PM_LIST_ID    =vps.PM_LIST_ID WHERE vp.pm_list_year=:year and  vp.vendor_id in (:vendorId)) vpj  LEFT OUTER JOIN  VENDORPM_LIST_ITEM_RESULT vtr 
		   ON vtr.PM_LIST_ITEM_ID=vpj.PM_LIST_ITEM_ID AND vtr.PM_TMPLT_ATTR_NAME='Comments') vgrp, VENDORPM_LIST_ITEM_IOP viop, SITE_INFO_TBL si where
		   vgrp.pm_list_id=viop.pm_list_id and viop.PM_LOCATION_UNID=si.site_unid and viop.PM_LOCATION_UNID=vgrp.pm_item_unid and ((vgrp.PM_LIST_ITEM_UUID=viop.PM_LIST_ITEM_UUID) OR ( vgrp.PM_LIST_ITEM_UUID   IS NULL AND viop.PM_LIST_ITEM_UUID IS NULL ))
		   and (upper(vgrp.pm_location_name) like searchQuery or vgrp.site_id like searchQuery or vgrp.ps_location_id like searchQuery)
		   union
		SELECT vpj.*, null comments,si.SITE_LONGITITUDE,si.SITE_LATITUDE,si.SITE_COUNTY FROM
		  (SELECT vps.PM_LIST_ITEM_ID,  vps.PM_LIST_ID,  SUBSTR(vps.PM_LOCATION_NAME, INSTR(vps.PM_LOCATION_NAME, '^')   +1) PM_LOCATION_NAME,  SUBSTR(vps.PM_LOCATION_NAME,0, INSTR(vps.PM_LOCATION_NAME, '^') -1) SITE_ID,
		   vps.PS_LOCATION_ID, vps.MDG_ID,  vps.PM_LOCATION_UNID "PM_ITEM_UNID",  vps.PM_COST, 0 "PRICE", '' "LINE",'' "SCHEDULE",''
		   "ITEM_LINE_STATUS", '' "LINE_SCH_MATCH_STATUS",'' "LINE_RECV_STATUS", vps.PM_ITEM_START_DATE,
		   vps.PM_ITEM_DUE_DATE,vps.PM_ITEM_STATUS, to_timestamp(vps.PM_ITEM_COMPLETED_DATE),  vps.COMPLETED_BY,'' "UPDATE_ACTION", vps.LAST_UPDATED_BY,
		   vps.LAST_UPDATED_DATE,
			 vp.PO_NUM,vp.PM_TYPE_NAME,vp.PS_ITEM_ID,vps.PM_LIST_ITEM_UUID,vp.PM_LIST_NAME,
			 vp.is_vendor_requested, vp.is_completed, vp.pm_list_status,null as "PM_TMPLT_ATTR_NEW_VALUE",vps.DESCRIPTION,vps.PO_ITEM_ID,vps.EQUIPMENT_UNID,vps.INSPECTION_TYPE,vps.FIRE_ZONE_SECTOR FROM vendorpm_list_item_iop vps
		  LEFT OUTER JOIN
			(SELECT vl.*,  vr.PM_TYPE_NAME FROM VENDORPM_LIST vl, VENDORPM_TYPE_REF vr  WHERE vl.PM_TYPE_ID=vr.PM_TYPE_ID
			AND ((vl.IS_VENDOR_REQUESTED='Y' and vl.PO_NUM is null) or (vl.PS_ITEM_ID='EXP-PLNT-SURVEY' and vl.PM_LIST_NAME like '%GO95%'))  ) vp ON vp.PM_LIST_ID =vps.PM_LIST_ID
		  WHERE vp.pm_list_year=:year AND vp.vendor_id    IN (:vendorId) ) vpj, SITE_INFO_TBL si where (upper(vpj.pm_location_name) like searchQuery or vpj.site_id like searchQuery or vpj.ps_location_id like searchQuery) and vpj.PM_ITEM_UNID = si.SITE_UNID) vall`,		
	'getPMTypeTemplateAttributes': `SELECT vatr.PM_TMPLT_ATTR_NAME,vatr.PM_TYPE_ID,vatr.IS_MANDATORY,vatr.PM_TMPLT_ATTR_ID,vatr.PM_TMPLT_ATTR_FLD_VALUE,vatr.BACKEND_SYS_UPD,vatr.PM_TMPLT_ATTR_FLD_LBLMAP,vatr.PM_TMPLT_ATTR_FLD_TYPE,vlm.PM_TEMPLATE_ID,vatr.PM_TMPLT_ATTR_FLD_GROUP FROM VENDORPM_TYPE_REF vpr, VENDORPM_TEMPLATE_REF vtr, VENDORPM_TMPLT_ATTR_REF vatr, VENDORPM_LIST_TMPLT_MAP vlm WHERE vpr.PM_TYPE_ID = vtr.PM_TYPE_ID AND vtr.PM_TEMPLATE_ID= vlm.PM_TEMPLATE_ID AND vlm.PM_TMPLT_ATTR_ID = vatr.PM_TMPLT_ATTR_ID AND vatr.PM_TYPE_ID= vtr.PM_TYPE_ID AND vtr.ACTIVE_IND='Y' AND vpr.PM_TYPE_NAME=:PM_TYPE`,
	'getPMInspectionAttributes': `SELECT vatr.PM_TMPLT_ATTR_NAME,vatr.PM_TYPE_ID,vatr.IS_MANDATORY,vatr.PM_TMPLT_ATTR_ID,vatr.PM_TMPLT_ATTR_FLD_VALUE,vatr.BACKEND_SYS_UPD,vatr.PM_TMPLT_ATTR_FLD_LBLMAP,vatr.PM_TMPLT_ATTR_FLD_TYPE,vlm.PM_TEMPLATE_ID,vatr.PM_TMPLT_ATTR_FLD_GROUP FROM VENDORPM_TYPE_REF vpr, VENDORPM_TEMPLATE_REF vtr, VENDORPM_TMPLT_ATTR_REF vatr, VENDORPM_LIST_TMPLT_MAP vlm WHERE vpr.PM_TYPE_ID = vtr.PM_TYPE_ID AND vtr.PM_TEMPLATE_ID= vlm.PM_TEMPLATE_ID AND vlm.PM_TMPLT_ATTR_ID = vatr.PM_TMPLT_ATTR_ID AND vatr.PM_TYPE_ID= vtr.PM_TYPE_ID AND vpr.PM_TYPE_NAME=:PM_TYPE AND vtr.PM_TEMPLATE_NAME=:TEMPLATE_NAME`,
	'getAttachmentSequence': 'select VENDORPM_ATTACHMENTS_SEQ.nextval from DUAL',
	'getPMTemplateRefTableData': 'select * from vendorpm_template_ref',
	'getPMlistData': "select * from vendorpm_list where pm_list_id=:pmListId and pm_list_status = 'REQUESTED'",
	'getVPFilesAttachmentSequence': 'select VP_FILES_SEQ.nextval from DUAL',
	'getIOPTableSequence': 'SELECT VENDORPM_LIST_ITEM_IOP_SEQ.NEXTVAL FROM (select level from dual connect by level <= :addListItemsLength)',
	'insertIntoIOP': 'insert into VENDORPM_LIST_ITEM_IOP values(',
	'uploadAttachment': 'insert into vendorpm_attachments(PM_ATTACHMENTS_ID,PM_LIST_ID,PM_LIST_ITEM_ID,PM_LOCATION_UNID,PM_FILE_CATEGORY,PM_FILE_NAME,PM_FILE_TYPE,PM_FILE_SIZE,PM_FILE_DATA,LAST_UPDATED_BY, LAST_UPDATED_DATE, ASSOCIATED_PM_LISTS) values(:PM_ATTACHMENTS_ID,:PM_LIST_ID,:PM_LIST_ITEM_ID,:PM_LOCATION_UNID,:PM_FILE_CATEGORY,:PM_FILE_NAME,:PM_FILE_TYPE,:PM_FILE_SIZE,:PM_FILE_DATA,:LAST_UPDATED_BY, SYSDATE, :ASSOCIATED_PM_LISTS)',
	'insertActions': 'insert into ACTION_LOG_TBL(USER_ID,EMAIL_ADDRESS,VENDOR_ID,MARKET,SUB_MARKET,WORKORDER_ID,ACTION,ACTION_NAME,ACTION_OPTION,OSW_ID,CREATED_DATE) values(:USER_ID,:EMAIL_ADDRESS,:VENDOR_ID,:MARKET,:SUB_MARKET,:WORKORDER_ID,:ACTION,:ACTION_NAME,:ACTION_OPTION,:OSW_ID, SYSTIMESTAMP)',
	'recentActivity':'select * from sector_lock_unlock_request where gc_user_id=:USER_ID and lock_unlock_request_id in(WITH added_row_number AS (SELECT lock_unlock_request_id,site_name,ROW_NUMBER() OVER(PARTITION BY work_order_id ORDER BY lock_unlock_request_id DESC) AS row_number FROM sector_lock_unlock_request) SELECT lock_unlock_request_id FROM added_row_number WHERE row_number = 1) order by last_update_date desc FETCH FIRST 20 ROWS ONLY',
	'uploadVPFilesAttachment': 'insert into VP_FILES(ATTACHMENTS_ID,FILE_CATEGORY,FILE_NAME,FILE_TYPE,FILE_SIZE,FILE_DATA,LAST_UPDATED_BY, LAST_UPDATED_DATE) values(:PM_ATTACHMENTS_ID,:PM_FILE_CATEGORY,:PM_FILE_NAME,:PM_FILE_TYPE,:PM_FILE_SIZE,:PM_FILE_DATA,:LAST_UPDATED_BY, SYSDATE)',
	'updateAttachment': 'update VENDORPM_ATTACHMENTS set PM_FILE_NAME=:PM_FILE_NAME,PM_FILE_TYPE=:PM_FILE_TYPE,PM_FILE_SIZE=:PM_FILE_SIZE,PM_FILE_DATA=:PM_FILE_DATA,LAST_UPDATED_BY=:LAST_UPDATED_BY, LAST_UPDATED_DATE=SYSDATE where PM_ATTACHMENTS_ID=:PM_ATTACHMENTS_ID',
	'updateVPFilesAttachment': 'update VP_FILES set FILE_NAME=:PM_FILE_NAME,FILE_TYPE=:PM_FILE_TYPE,FILE_SIZE=:PM_FILE_SIZE,FILE_DATA=:PM_FILE_DATA,LAST_UPDATED_BY=:LAST_UPDATED_BY, LAST_UPDATED_DATE=SYSDATE where ATTACHMENTS_ID=:PM_ATTACHMENTS_ID',
	'getAttachments': 'select * from vendorpm_attachments where ASSOCIATED_PM_LISTS like :pmListId and PM_FILE_CATEGORY=:category',
	'getVPFileAttachments': 'select * from VP_FILES where FILE_CATEGORY=:category',
	'getPMListYears': 'select distinct PM_LIST_YEAR as year from VENDORPM_LIST',
	'getVendorEmailList': 'select * from pm_activity_notify',
	'getVendorEmailDevList': "SELECT dev.DEVIATION_NAME, vp.PM_LIST_NAME, vp.PM_LIST_ID, vp.PO_NUM,vp.vendor_id,vp.vendor_name,vp.VENDOR_EMAIL, vpi.PM_LOCATION_NAME, ins.PM_LIST_ITEM_ID, ins.INSP_COMPLETION_DATE, ins.INSP_COMMENTS, dev.DEVIATION_COMMENTS FROM vendorpm_list vp, vendorpm_list_item_iop vpi, GO95_INSP_DEVIATION_DETAILS dev , GO95_INSPECTION_RSLT_SMRY ins WHERE vp.pm_list_id=vpi.pm_list_id and vpi.PM_LIST_ITEM_ID=ins.PM_LIST_ITEM_ID and vpi.pm_list_id=ins.pm_list_id and vpi.EQUIPMENT_UNID=ins.POLE_UNID and ins.INSPECTION_UNID=dev.INSPECTION_UNID and dev.DEVIATION_STATUS='RETURNED'",
	'updateVendorsNotifyFlag': `update vendorpm_list_item_iop set ACTIVTY_TRACKER='NOTIFIED' where pm_item_status='RECEIVED' and PM_LIST_ITEM_ID in (`,
	'inserPMTypeAttributesValues': `DECLARE
			ATTR_DATA VENDORPM_ITEM_RSLT_TYP;
			PM_DATA VENDORPM_ITEM_STATUS_RSLT_TYP;
			ATTR_DATA_ARRAY VENDORPM_ITEM_RSLT_TYP_ARR;
			ATTR_DATA_STS_ARRAY VENDORPM_ITEM_STS_RSLT_TYP_ARR;
			ITEMCO integer := 0;
			UNQ_ITEMCO integer := 0;
			
		BEGIN

			ITEMCO := :ITEMCOUNT;
			UNQ_ITEMCO := :UNQ_ITEMCOUNT;
			ATTR_DATA_ARRAY:= VENDORPM_ITEM_RSLT_TYP_ARR();
			ATTR_DATA_STS_ARRAY:= VENDORPM_ITEM_STS_RSLT_TYP_ARR();

			for idx in 1 .. ITEMCO
			loop
				ATTR_DATA_ARRAY.extend;

				ATTR_DATA := VENDORPM_ITEM_RSLT_TYP(null,null,null,null,null,null,null,null,null,null,null);
				ATTR_DATA.PM_LIST_ID:= :PM_LIST_ID(idx);
				ATTR_DATA.PM_LIST_ITEM_ID:= :PM_LIST_ITEM_ID(idx);
				ATTR_DATA.PM_TEMPLATE_ID:= :PM_TEMPLATE_ID(idx);
				ATTR_DATA.PM_TMPLT_ATTR_ID:= :PM_TMPLT_ATTR_ID(idx);
				ATTR_DATA.PM_TMPLT_ATTR_NAME:= :PM_TMPLT_ATTR_NAME(idx);
				ATTR_DATA.PM_TMPLT_ATTR_UNID:= :PM_TMPLT_ATTR_UNID(idx);
				ATTR_DATA.PM_TMPLT_ATTR_OLD_VALUE:= :PM_TMPLT_ATTR_OLD_VALUE(idx);
				ATTR_DATA.PM_TMPLT_ATTR_NEW_VALUE:= :PM_TMPLT_ATTR_NEW_VALUE(idx);
				ATTR_DATA.PM_TMPLT_ATTR_NEW_VALUE_SENT:= :PM_TMPLT_ATTR_NEW_VALUE_SENT(idx);
				ATTR_DATA.PM_TMPLT_ATTR_ACTION:= :PM_TMPLT_ATTR_ACTION(idx);
				ATTR_DATA.LAST_UPDATED_BY:= :LAST_UPDATED_BY(idx);

				ATTR_DATA_ARRAY(idx) := ATTR_DATA;
			end loop;

			for idx in 1 .. UNQ_ITEMCO
			loop
				ATTR_DATA_STS_ARRAY.extend;

				PM_DATA := VENDORPM_ITEM_STATUS_RSLT_TYP(null,null,null);
				PM_DATA.PM_LIST_ID:= :UNQ_PM_LIST_ID(idx);
				PM_DATA.PM_LIST_ITEM_ID:= :UNQ_PM_LIST_ITEM_ID(idx);
				PM_DATA.LAST_UPDATED_BY:= :UNQ_LAST_UPDATED_BY(idx);

				ATTR_DATA_STS_ARRAY(idx) := PM_DATA;
			end loop;
 
     		VENDORPM_ATTR_CREATOR(PM_ITEM_RSLT=>ATTR_DATA_ARRAY, PM_STATUS_RSLT=>ATTR_DATA_STS_ARRAY, RESULT_MSG=>:RESULT_MSG);
	  	END;
`,
	'insertPollDataToPSTable': `DECLARE
			PSTABLE_DATA VENDORPM_LIST_ITEM_PS_TYP;
			PSTABLE_DATA_ARRAY VENDORPM_LIST_ITEM_PS_TYP_ARR;
			ITEMCO integer := 0;
			
		BEGIN

			ITEMCO := :ITEMCOUNT;
			PSTABLE_DATA_ARRAY:= VENDORPM_LIST_ITEM_PS_TYP_ARR();

			for idx in 1 .. ITEMCO
			loop
				PSTABLE_DATA_ARRAY.extend;

				PSTABLE_DATA := VENDORPM_LIST_ITEM_PS_TYP(null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null);

				PSTABLE_DATA.PM_LIST_ID:= :PM_LIST_ID(idx);
				PSTABLE_DATA.PM_LOCATION_NAME:= :PM_LOCATION_NAME(idx);
				PSTABLE_DATA.PS_LOCATION_ID:= :PS_LOCATION_ID(idx);
				PSTABLE_DATA.PM_ITEM_UNID:= :PM_ITEM_UNID(idx);
				PSTABLE_DATA.PM_COST:= :PM_COST(idx);
				PSTABLE_DATA.PRICE:= :PRICE(idx);
				PSTABLE_DATA.LINE:= :LINE(idx);
				PSTABLE_DATA.SCHEDULE:= :SCHEDULE(idx);
				PSTABLE_DATA.ITEM_LINE_STATUS:= :ITEM_LINE_STATUS(idx);
				PSTABLE_DATA.LINE_SCH_MATCH_STATUS:= :LINE_SCH_MATCH_STATUS(idx);
				PSTABLE_DATA.LINE_RECV_STATUS:= :LINE_RECV_STATUS(idx);
				PSTABLE_DATA.RECEIVED_QTY:= :RECEIVED_QTY(idx);
				PSTABLE_DATA.PM_ITEM_START_DATE:= :PM_ITEM_START_DATE(idx);
				PSTABLE_DATA.PM_ITEM_DUE_DATE:= :PM_ITEM_DUE_DATE(idx);
				PSTABLE_DATA.PM_ITEM_STATUS:= :PM_ITEM_STATUS(idx);
				PSTABLE_DATA.UPDATE_ACTION:= :UPDATE_ACTION(idx);
				PSTABLE_DATA.LAST_UPDATED_BY:= :LAST_UPDATED_BY(idx);
				PSTABLE_DATA.PM_LIST_ITEM_UUID:= :PM_LIST_ITEM_UUID(idx);

				PSTABLE_DATA_ARRAY(idx) := PSTABLE_DATA;
			end loop;
 
     		VENDORPM_PS_ITEM_CREATOR(pm_list_ps_item=>PSTABLE_DATA_ARRAY, RESULT_MSG=>:RESULT_MSG);
	  	END;`,
	'changePollFlagToN': "UPDATE VENDORPM_LIST SET PS_POLL_IND='N',PM_LIST_STATUS='PENDING',LAST_UPDATED_BY='SYSTEM_UPDATE',LAST_UPDATED_DATE=SYSTIMESTAMP WHERE PM_LIST_MANE IN (",
	'getCompletedItemsAttributesData': "SELECT vpr.PM_ITEM_RESULT_ID,vpr.pm_template_id,vpr.PM_TMPLT_ATTR_NEW_VALUE_SENT, vpr.PM_TMPLT_ATTR_ID, vpr.PM_TMPLT_ATTR_NAME, vpr.PM_TMPLT_ATTR_OLD_VALUE, vpr.PM_TMPLT_ATTR_NEW_VALUE,vtar.PM_TMPLT_ATTR_FLD_LBLMAP, vtar.IS_MANDATORY, vtar.PM_TMPLT_ATTR_FLD_TYPE FROM VENDORPM_LIST_ITEM_RESULT vpr, VENDORPM_TMPLT_ATTR_REF vtar, VENDORPM_TEMPLATE_REF vtr WHERE  vtar.PM_TMPLT_ATTR_ID = vpr.PM_TMPLT_ATTR_ID and vtar.PM_TMPLT_ATTR_NAME=vpr.PM_TMPLT_ATTR_NAME AND vtr.PM_TEMPLATE_ID=vpr.PM_TEMPLATE_ID and vtar.PM_TYPE_ID=vtr.PM_TYPE_ID and vpr.PM_LIST_ITEM_ID in (",
	'getToBeNotifiedPMListItems': 'Select * from PM_NOTIFYPO_VIEW',
	'getPINdetails': "select PM_REF_NAME,PM_LIST_ID,PO_NUM,PO_BU,PO_STATUS,EMAIL_DISTRO,PM_AUTH_PIN from VENDORPM_PIN_AUTHORIZE where PM_AUTH_PIN = :PIN",
	'updatePONUM': "update vendorpm_list set po_num=:PO_NUM, po_status=(SELECT PO_STATUS FROM VENDORPM_POSTATUS_REF WHERE lower(PO_STATUS_CD)=:PO_STATUS),PO_ENTERED_DATE=TO_TIMESTAMP(:PO_DATE,'DD-Mon-YYYY'),last_updated_by=:email,PS_POLL_IND='Y',last_updated_date=SYSTIMESTAMP where pm_list_id=:PM_LIST_ID",
	'getPOFromPSTable': "SELECT distinct po_id as PO_ID, po_status as STATUS, po_dt as PO_DATE FROM ps_z_nst_po_detail WHERE business_unit = :po_bu AND po_ref = :name and po_status not in ('DN') ",
	'updateNotifyPOFlag': "update VENDORPM_LIST set NOTIFY_POTEAM='N',last_updated_by='SYSTEM_UPDATE',last_updated_date=SYSTIMESTAMP where pm_list_id in (",
	'updateGO95CostPONotifyEmailFlags': `update VENDORPM_LIST_ITEM_IOP set ACTIVTY_TRACKER = 'COST_NOTIFIED' WHERE 
		 PM_LIST_ITEM_ID in (select pm_list_item_id from GO95_NOTIFYPO_VIEW where PM_ITEM_ACTION='UPDATE') and pm_list_id  IN ( `,
	'updateGO95ReceivePONotifyEmailFlags': `update VENDORPM_LIST_ITEM_IOP set ACTIVTY_TRACKER = 'RECEIVE_NOTIFIED' WHERE 
		 PM_LIST_ITEM_ID in (select pm_list_item_id from GO95_NOTIFYPO_VIEW where PM_ITEM_ACTION='RECEIVED') and pm_list_id  IN ( `,
	'updateNotifyStateFlag': "update VENDORPM_PROCESS_STG set PO_NOTIFY_STATE='NOTIFIED',last_updated_date=SYSTIMESTAMP where pm_list_id in (",
	'getToBePolledPMLists': 'Select * from PM_POLL_PO_VIEW',
	'getCommonFilesList': 'select ATTACHMENTS_ID, FILE_CATEGORY, FILE_NAME,FILE_TYPE, FILE_SIZE,LAST_UPDATED_BY,LAST_UPDATED_DATE from vp_files',
	'getPMListActivityLog': 'select * from VENDORPM_LIST_ACTIVITYLOG where pm_list_id=:pm_list_id order by last_updated_date desc',
	'getPMListHistoryLog': `select vl.*, SUBSTR(vi.PM_LOCATION_NAME, INSTR(vi.PM_LOCATION_NAME, '^') +1) SITE_NAME , vi.MDG_ID as MDG_LC, vi.LINE_NUMBER from VENDORPM_LIST_HISTORY vl, VENDORPM_LIST_ITEM_IOP vi where vl.pm_list_id=:pm_list_id and vl.pm_list_id=vi.pm_list_id and vl.pm_list_item_id = vi.pm_list_item_id order by vl.last_updated_date desc`,
	'getPMListHistoryLogForList': `select vl.*, vi.PM_LIST_NAME, vi.PO_NUM, vi.PM_LIST_STATUS, vi.S4_PO_NUM, vi.S4_PO_STATUS, vi.FUZE_TRACKINGNUM, vi.ORDER_STATUS, vi.CART_ID, vi.ESA_ORDER_NUM from vendorpm_list_history vl, vendorpm_list vi where vl.pm_list_id =:pm_list_id AND vl.pm_list_id = vi.pm_list_id AND vl.pm_list_item_id IS NULL ORDER BY vl.last_updated_date DESC`,
	'getLastPMDateSites': `SELECT MDG_ID,PM_ITEM_UNID, SUBSTR(PM_LOCATION_NAME, INSTR(PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME,SUBSTR(PM_LOCATION_NAME,0,INSTR(PM_LOCATION_NAME, '^')-1) PM_SITE_ID,count(*),max(PM_ITEM_COMPLETED_DATE) as LAST_COMPLETED_DATE FROM vendorpm_list_item_ps WHERE PM_ITEM_COMPLETED_DATE IS NOT NULL and pm_item_status in ('COMPLETED','RESUBMITTED','ACCEPTED','RECEIVED','INVOICED','CLOSED') AND pm_list_id IN (SELECT pm_list_id FROM vendorpm_list WHERE upper(sub_market)=:submarket  AND PS_ITEM_ID = :pmTypeItemId AND po_num IS NOT NULL and created_date >= (SYSTIMESTAMP+1 - INTERVAL '2' YEAR) ) GROUP BY MDG_ID, PM_ITEM_COMPLETED_DATE, pm_location_name,PM_ITEM_UNID`,
	'getPSPollDataFromPSTable': `SELECT a.business_unit "PO BU", a.po_id "PO ID", a.po_ref "PO Reference", a.po_dt "PO Date", a.po_status "PO Status",a.inv_item_id "PO ItemId", TO_CHAR(a.merchandise_amt, '9999999999.99') "Merchandise Amt",a.descr254 "Item Description", a.descr254_mixed "Transaction Item Descr", a.line_nbr "Line", a.sched_nbr "Sched", a.match_status_ln_po "Sched Match Status", a.cancel_status "Ln Status", a.cancel_status "Sched Status", a.distrib_ln_status "Distrib Status",recv_status "Recv Status", a.qty_vchr "Vchr Qty Asset", a.qty_vchr "Vchr Qty",TO_CHAR(a.qty_po, '9999999999.99') "PO Qty",b.QTY_RECV "Recv Qty",b.QTY_MATCHED "Matched Qty", TO_CHAR(a.price_po, '9999999999.99') "Price", a.due_dt "Due Date", a.location "Location", a.shipto_id "Ship To", a.project_id "Project ID", a.descr "Proj Descr", a.project_type "Proj Type", a.deptid "Cost Center", a.product "Product", a.buyer_descr "Buyer", a.created_by_user "Creator", a.lastupdoprid "Last Modified By", a.approver_name "Suggested Approver", a.inv_item_id "PM_TYPE_ITEM_ID", a.last_dttm_update "Last Dttm", a.activity_date "Last Activ", a.vendor_id "Vendor ps_id", a.name1 "Vendor Name", a.buyer_id "Buyer EmpId" FROM ps_z_nst_po_detail a,PS_Z_PO_REC_MTCH_V b WHERE a.po_id=b.po_id AND a.sched_nbr=b.sched_nbr and a.line_nbr=b.line_nbr and a.business_unit IN (`,
	'loadApprovedPMList':
		`DECLARE
			PM_LIST_ITEM VENDORPM_LIST_ITEM_TYP;
			PM_LIST VENDORPM_LIST_TYP;
			PSTABLE_DATA VENDORPM_LIST_ITEM_PS_TYP;

			PM_LIST_ITEM_ARRAY VENDORPM_LIST_ITEM_TYP_ARR;
			PM_LIST_ARRAY VENDORPM_LIST_TYP_ARR;
			PSTABLE_DATA_ARRAY VENDORPM_LIST_ITEM_PS_TYP_ARR;

			PM_LIST_ITEMCOUNT integer := 0;
			PM_LIST_COUNT integer := 0;
			PS_ITEMCOUNT integer := 0;
			
		BEGIN

			PM_LIST_ITEMCOUNT := :IOP_ITEMCOUNT;
			PM_LIST_COUNT := :PMLIST_ITEMCOUNT;
			PS_ITEMCOUNT := :PS_ITEMCOUNT;

			PM_LIST_ITEM_ARRAY := VENDORPM_LIST_ITEM_TYP_ARR();
			PM_LIST_ARRAY := VENDORPM_LIST_TYP_ARR();
			PSTABLE_DATA_ARRAY:= VENDORPM_LIST_ITEM_PS_TYP_ARR();

			for idx in 1 .. PM_LIST_COUNT
			loop
				PM_LIST_ARRAY.extend;

				PM_LIST := VENDORPM_LIST_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
				
				PM_LIST.PM_LIST_NAME := :PM_LIST_NAME(idx);
				PM_LIST.PM_LIST_YEAR := :PM_LIST_YEAR(idx);
				PM_LIST.PM_TYPE := :PM_TYPE(idx);
				PM_LIST.FREQUENCY := :FREQUENCY(idx);
				PM_LIST.MARKET := :MARKET(idx);
				PM_LIST.SUB_MARKET := :SUB_MARKET(idx);
				PM_LIST.PM_GROUP := :PM_GROUP(idx);
				PM_LIST.PM_MANAGER := :PM_MANAGER(idx);
				PM_LIST.PM_MANAGER_ID := :PM_MANAGER_ID(idx);
				PM_LIST.LOCATION_TYPE := :LOCATION_TYPE(idx);
				PM_LIST.PS_ITEM_ID := :PS_ITEM_ID(idx);
				PM_LIST.BUYER := :BUYER(idx);
				PM_LIST.CREATER := :CREATER(idx);
				PM_LIST.APPROVER := :APPROVER(idx);
				PM_LIST.VENDOR_ID := :VENDOR_ID(idx);
				PM_LIST.VENDOR_NAME := :VENDOR_NAME(idx);
				PM_LIST.VENDOR_PSID := :VENDOR_PSID(idx);
				PM_LIST.PO_BU := :PO_BU(idx);
				PM_LIST.COST_CENTER := :COST_CENTER(idx);
				PM_LIST.PRODUCT_CD := :PRODUCT_CD(idx);
				PM_LIST.EXPENSE_PROJ_ID := :EXPENSE_PROJ_ID(idx);
				PM_LIST.PO_EMAIL_DISTRO := :PO_EMAIL_DISTRO(idx);
				PM_LIST.PO_NUM := :PO_NUM(idx);
				PM_LIST.PM_LIST_STATUS := :PM_LIST_STATUS(idx);
				PM_LIST.PS_POLL_IND := :PS_POLL_IND(idx);
				PM_LIST.NOTIFY_POTEAM := :NOTIFY_POTEAM(idx);
				PM_LIST.APPLY_PM_VENDOR := :APPLY_PM_VENDOR(idx);
				PM_LIST.PO_ENTERED_DATE := :PO_ENTERED_DATE(idx);
				PM_LIST.PM_BATCH_SIZE := :PM_BATCH_SIZE(idx);
				PM_LIST.PO_STATUS := :PO_STATUS(idx);
				PM_LIST.BUYER_ID := :BUYER_ID(idx);
				PM_LIST.EMP_ID := :EMP_ID(idx);
				PM_LIST.IS_COMPLETED := :IS_COMPLETED(idx);
				PM_LIST.IS_VENDOR_REQUESTED := :IS_VENDOR_REQUESTED(idx);
				PM_LIST.BUYER_EMAIL := :BUYER_EMAIL(idx);
				PM_LIST.MANAGER_EMAIL := :MANAGER_EMAIL(idx);
				PM_LIST.VENDOR_EMAIL := :VENDOR_EMAIL(idx);
				PM_LIST.ASSOCIATED_TYPE_ID := :ASSOCIATED_TYPE_ID(idx);
				PM_LIST.MMID := :MMID(idx);
				PM_LIST.WBS_ELEMENT := :WBS_ELEMENT(idx);
				PM_LIST.ENTERPRISE_ID := :ENTERPRISE_ID(idx);
				PM_LIST.createdBy_EID := :createdBy_EID(idx);
				PM_LIST.modifiedBy_EID := :modifiedBy_EID(idx);
				PM_LIST.IS_CREATED_BY_FE := :IS_CREATED_BY_FE(idx);
				PM_LIST.CREATOR_EMAIL := :CREATOR_EMAIL(idx);
				
				PM_LIST_ARRAY(idx) := PM_LIST;
			end loop;

			for idx1 in 1 .. PM_LIST_ITEMCOUNT
			loop
				PM_LIST_ITEM_ARRAY.extend;

				PM_LIST_ITEM := VENDORPM_LIST_ITEM_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null, null,null,null,null);

				PM_LIST_ITEM.PM_LOCATION_NAME:= :PM_LOCATION_NAME_IOP(idx1);
				PM_LIST_ITEM.PM_LOCATION_STATUS:= :PM_LOCATION_STATUS(idx1);
				PM_LIST_ITEM.PM_LOCATION_UNID:= :PM_LOCATION_UNID(idx1);
				PM_LIST_ITEM.PS_LOCATION_ID:= :PS_LOCATION_ID_IOP(idx1);
				PM_LIST_ITEM.PM_EQUIPMENT_MAKER:= :PM_EQUIPMENT_MAKER(idx1);
                PM_LIST_ITEM.PM_LOCATION_ONAIR_DATE:= :PM_LOCATION_ONAIR_DATE(idx1);
				PM_LIST_ITEM.PM_LOCATION_CALLOUTZONE:= :PM_LOCATION_CALLOUTZONE(idx1);
				PM_LIST_ITEM.SWITCH_NAME:= :SWITCH_NAME(idx1);
				PM_LIST_ITEM.LOCATION_MANAGER:= :LOCATION_MANAGER(idx1);
				PM_LIST_ITEM.LOCATION_MANAGER_ID:= :LOCATION_MANAGER_ID(idx1);
				PM_LIST_ITEM.FIELDENGINEER:= :FIELDENGINEER(idx1);
				PM_LIST_ITEM.FIELDENGINEER_ID:= :FIELDENGINEER_ID(idx1);
				PM_LIST_ITEM.PM_COST:= :PM_COST_IOP(idx1);
				PM_LIST_ITEM.LOCATION_PRIORITY:= :LOCATION_PRIORITY(idx1);
				PM_LIST_ITEM.EQUIPMENT_STATUS:= :EQUIPMENT_STATUS(idx1);
				PM_LIST_ITEM.PM_ITEM_START_DATE:= :PM_ITEM_START_DATE_IOP(idx1);
				PM_LIST_ITEM.PM_ITEM_DUE_DATE:= :PM_ITEM_DUE_DATE_IOP(idx1);
				PM_LIST_ITEM.PM_ITEM_STATUS:= :PM_ITEM_STATUS_IOP(idx1);
				PM_LIST_ITEM.DEFAULT_PM_VENDOR_ID:= :DEFAULT_PM_VENDOR_ID(idx1);
				PM_LIST_ITEM.DEFAULT_PM_VENDOR_NAME:= :DEFAULT_PM_VENDOR_NAME(idx1);
				PM_LIST_ITEM.INCLUDED_IN_PMLIST:= :INCLUDED_IN_PMLIST(idx1);
				PM_LIST_ITEM.PO_ITEM_ID := :PO_ITEM_ID(idx1);
				PM_LIST_ITEM.DESCRIPTION := :DESCRIPTION(idx1);
				PM_LIST_ITEM.TOTAL_COST := :TOTAL_COST(idx1);
				PM_LIST_ITEM.SCHEDULED_DATE := :SCHEDULED_DATE(idx1);
				PM_LIST_ITEM.PO_ITEM_DESCRIPTION := :PO_ITEM_DESCRIPTION(idx1);
				PM_LIST_ITEM.EQUIPMENT_UNID := :EQUIPMENT_UNID(idx1);
				PM_LIST_ITEM.FIRE_ZONE_SECTOR := :FIRE_ZONE_SECTOR(idx1);
				PM_LIST_ITEM.INSPECTION_TYPE := :INSPECTION_TYPE(idx1);
				PM_LIST_ITEM.COMPANY_CODE := :COMPANY_CODE(idx1);
				PM_LIST_ITEM.MMID := :MMID_ITEM(idx1);
				PM_LIST_ITEM.MDG_ID := :MDG_ID(idx1);
				PM_LIST_ITEM.LOCUS_ID := :LOCUS_ID(idx1);
				PM_LIST_ITEM.PM_INTERVAL:= :PM_INTERVAL(idx1);
				PM_LIST_ITEM.DEFAULT_DUEDATE:= :DEFAULT_DUEDATE(idx1);
				
				PM_LIST_ITEM_ARRAY(idx1) := PM_LIST_ITEM;
			end loop;

			for idx in 1 .. PS_ITEMCOUNT
			loop
				PSTABLE_DATA_ARRAY.extend;

				PSTABLE_DATA := VENDORPM_LIST_ITEM_PS_TYP(null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null);

				PSTABLE_DATA.PM_LIST_ID:= :PM_LIST_ID(idx);
				PSTABLE_DATA.PM_LOCATION_NAME:= :PM_LOCATION_NAME_PS(idx);
				PSTABLE_DATA.PS_LOCATION_ID:= :PS_LOCATION_ID_PS(idx);
				PSTABLE_DATA.PM_ITEM_UNID:= :PM_ITEM_UNID(idx);
				PSTABLE_DATA.PM_COST:= :PM_COST(idx);
				PSTABLE_DATA.PRICE:= :PRICE(idx);
				PSTABLE_DATA.LINE:= :LINE(idx);
				PSTABLE_DATA.SCHEDULE:= :SCHEDULE(idx);
				PSTABLE_DATA.ITEM_LINE_STATUS:= :ITEM_LINE_STATUS(idx);
				PSTABLE_DATA.LINE_SCH_MATCH_STATUS:= :LINE_SCH_MATCH_STATUS(idx);
				PSTABLE_DATA.LINE_RECV_STATUS:= :LINE_RECV_STATUS(idx);
				PSTABLE_DATA.PM_ITEM_START_DATE:= :PM_ITEM_START_DATE(idx);
				PSTABLE_DATA.PM_ITEM_DUE_DATE:= :PM_ITEM_DUE_DATE(idx);
				PSTABLE_DATA.PM_ITEM_STATUS:= :PM_ITEM_STATUS(idx);
				PSTABLE_DATA.RECEIVED_QTY:= null;
				PSTABLE_DATA.UPDATE_ACTION:= :UPDATE_ACTION(idx);
				PSTABLE_DATA.LAST_UPDATED_BY:= :LAST_UPDATED_BY(idx);
				PSTABLE_DATA.PM_LIST_ITEM_UUID:= :PM_LIST_ITEM_UUID(idx);

				PSTABLE_DATA_ARRAY(idx) := PSTABLE_DATA;
			end loop;
			:RESULT_MSG := VPM_BULK_PM_CREATOR.CREATE_BULK_PM_TASKS (PM_LIST_ARRAY, PM_LIST_ITEM_ARRAY, PSTABLE_DATA_ARRAY);
	  	END;`,
	'getPOStatusRefTableData': 'select po_status_cd, po_status from vendorpm_postatus_ref',
	'insertPONumForPMLists': `DECLARE
			ROW_DATA VENDORPM_PO_UPD_TYP;
			TABLE_DATA_ARRAY VENDORPM_PO_UPD_ARR;
			ITEMCO integer := 0;
			
		BEGIN

			ITEMCO := :ITEMCOUNT;
			TABLE_DATA_ARRAY:= VENDORPM_PO_UPD_ARR();

			for idx in 1 .. ITEMCO
			loop
				TABLE_DATA_ARRAY.extend;

				ROW_DATA := VENDORPM_PO_UPD_TYP(null, null, null, null, null, null);

				ROW_DATA.PM_LIST_ID:= :PM_LIST_ID(idx);
				ROW_DATA.PO_NUM:= :PO_NUM(idx);
				ROW_DATA.PO_STATUS:= :PO_STATUS(idx);
				ROW_DATA.PO_DATE:= :PO_DATE(idx);
				ROW_DATA.PO_BU:= :PO_BU(idx);
				ROW_DATA.PM_LIST_STATUS:= :PM_LIST_STATUS(idx);

				TABLE_DATA_ARRAY(idx) := ROW_DATA;
			end loop;

			:RESULT_MSG := VPM_BULK_PM_CREATOR.UPDATE_BULK_PM_PO (TABLE_DATA_ARRAY);
	  	END;`,
	'getActiveSites': ` select distinct SUBSTR(vpi.PM_LOCATION_NAME, INSTR(vpi.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME,vpi.PO_ITEM_DESCRIPTION, SUBSTR(vpi.PM_LOCATION_NAME,0,INSTR(vpi.PM_LOCATION_NAME, '^')-1) PM_SITE_ID, vp.PM_LIST_ID, vp.pm_list_name, vpi.PM_LOCATION_UNID, vpi.PS_LOCATION_ID from vendorpm_list_item_iop vpi, vendorpm_list vp
	where vpi.pm_item_status in ('DRAFT', 'REQUESTED', 'IN PROGRESS', 'PENDING','PENDING_DRAFT') and vpi.pm_list_id=vp.pm_list_id 
	and vpi.INCLUDED_IN_PMLIST='Y' and vp.FREQUENCY='Adhoc' and lower(vp.SUB_MARKET)=:0 
	and vp.VENDOR_ID=:1 and lower(vp.MANAGER_ID)=:2 and vp.PM_LIST_YEAR in (:3, :4) `,
	'addOrMoveSites': `DECLARE
			SITE_DATA VENDORPM_LIST_ITEM_ADMRG_TYP;
			SITE_DATA_ARRAY VENDORPM_LIST_ITEM_ADMRG_ARR;
			ITEMCO integer := 0;
			
		BEGIN

			ITEMCO := :ITEMCOUNT;
			SITE_DATA_ARRAY:= VENDORPM_LIST_ITEM_ADMRG_ARR();

			for idx in 1 .. ITEMCO
			loop
				SITE_DATA_ARRAY.extend;

				SITE_DATA := VENDORPM_LIST_ITEM_ADMRG_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
				SITE_DATA.PM_LIST_ID_NEW := :PM_LIST_ID_NEW(idx);
				SITE_DATA.PM_LIST_ID_OLD := :PM_LIST_ID_OLD(idx);
				SITE_DATA.PM_LIST_ITEM_ID := :PM_LIST_ITEM_ID(idx);
				SITE_DATA.PO_NUM := :PO_NUM(idx);
				SITE_DATA.PM_LOCATION_NAME := :PM_LOCATION_NAME(idx);
				SITE_DATA.PM_LOCATION_STATUS := :PM_LOCATION_STATUS(idx);
				SITE_DATA.PM_LOCATION_UNID := :PM_LOCATION_UNID(idx);
				SITE_DATA.PS_LOCATION_ID := :PS_LOCATION_ID(idx);
				SITE_DATA.PM_LOCATIONGRP := :PM_LOCATIONGRP(idx);
				SITE_DATA.PM_EQUIPMENT_MAKER := :PM_EQUIPMENT_MAKER(idx);
				SITE_DATA.PM_LOCATION_CALLOUTZONE := :PM_LOCATION_CALLOUTZONE(idx);
				SITE_DATA.PM_LOCATION_ONAIR_DATE := :PM_LOCATION_ONAIR_DATE(idx);
				SITE_DATA.SWITCH_NAME := :SWITCH_NAME(idx);
				SITE_DATA.LOCATION_MANAGER := :LOCATION_MANAGER(idx);
				SITE_DATA.LOCATION_MANAGER_ID := :LOCATION_MANAGER_ID(idx);
				SITE_DATA.FIELDENGINEER := :FIELDENGINEER(idx);
				SITE_DATA.FIELDENGINEER_ID := :FIELDENGINEER_ID(idx);
				SITE_DATA.PM_COST := :PM_COST(idx);
				SITE_DATA.PM_ITEM_START_DATE := :PM_ITEM_START_DATE(idx);
				SITE_DATA.DEFAULT_DUEDATE := :DEFAULT_DUEDATE(idx);
				SITE_DATA.PM_INTERVAL := :PM_INTERVAL(idx);
				SITE_DATA.LAST_PM_COMPLETEDDATE := :LAST_PM_COMPLETEDDATE(idx);
				SITE_DATA.PM_ITEM_DUE_DATE := :PM_ITEM_DUE_DATE(idx);
				SITE_DATA.PM_ITEM_STATUS := :PM_ITEM_STATUS(idx);
				SITE_DATA.DEFAULT_PM_VENDOR_ID := :DEFAULT_PM_VENDOR_ID(idx);
				SITE_DATA.DEFAULT_PM_VENDOR_NAME := :DEFAULT_PM_VENDOR_NAME(idx);
				SITE_DATA.INCLUDED_IN_PMLIST := :INCLUDED_IN_PMLIST(idx);
				SITE_DATA.PM_ITEM_ACTION := :PM_ITEM_ACTION(idx);
				SITE_DATA.LAST_UPDATED_BY := :LAST_UPDATED_BY(idx);
				SITE_DATA.LOCATION_PRIORITY := :LOCATION_PRIORITY(idx);
				SITE_DATA.EQUIPMENT_STATUS := :EQUIPMENT_STATUS(idx);
				SITE_DATA.COMPANY_CODE := :COMPANY_CODE(idx);
				SITE_DATA.MDG_ID := :MDG_ID(idx);
				SITE_DATA.LOCUS_ID := :LOCUS_ID(idx);
				SITE_DATA.LINE_ID := :LINE_ID(idx);
				SITE_DATA.PO_LINE_ID := :PO_LINE_ID(idx);

				SITE_DATA_ARRAY(idx) := SITE_DATA;
			end loop;

			VENDORPM_ADMRG_SITE_ITEMS(pm_site_items_crt=>SITE_DATA_ARRAY, RESULT_MSG=>:RESULT_MSG);
 
	  	END;
`,
	'getActivePMLists': 'select * from PS_WEEKLY_POLL_VIEW',
	'getActivePMListsCount': 'select count(*) from PS_WEEKLY_POLL_VIEW',
	'syncSitesList':
		`DECLARE
			SITE_DATA SITE_INFO_TYP;
			EQUIPMET_DTLS SITE_EQUIPMENT_DETAIL_TYP;
			EQUIPMENT_ATTR_DATA SITE_EQUIPMENT_INFO_TYP;

			SITE_DATA_ARRAY SITE_INFO_TYP_ARR;
			EQUIPMET_DTLS_ARRAY SITE_EQUIPMENT_DETAIL_TYP_ARR;
			EQUIPMENT_ATTR_DATA_ARRAY SITE_EQUIPMENT_INFO_TYP_ARR;

			SITE_DATA_COUNT integer := 0;
			EQUIPMET_DTLS_COUNT integer := 0;
			EQUIPMENT_ATTR_DATA_COUNT integer := 0;
			
		BEGIN

			SITE_DATA_COUNT := :SITE_DATA_ITEMCOUNT;
			EQUIPMET_DTLS_COUNT := :EQUIPMET_DTLS_ITEMCOUNT;
			EQUIPMENT_ATTR_DATA_COUNT := :EQUIPMENT_ATTR_DATA_ITEMCOUNT;

			SITE_DATA_ARRAY := SITE_INFO_TYP_ARR();
			EQUIPMET_DTLS_ARRAY := SITE_EQUIPMENT_DETAIL_TYP_ARR();
			EQUIPMENT_ATTR_DATA_ARRAY:= SITE_EQUIPMENT_INFO_TYP_ARR();

			for idx in 1 .. SITE_DATA_COUNT
			loop
				SITE_DATA_ARRAY.extend;

				SITE_DATA := SITE_INFO_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
				
				SITE_DATA.SITE_UNID := :SITE_UNID(idx);
				SITE_DATA.SITE_ID := :SITE_ID(idx);
				SITE_DATA.SITE_NAME := :SITE_NAME(idx);
				SITE_DATA.PS_LOCATION_ID := :PS_LOCATION_ID(idx);
				SITE_DATA.MDG_ID := :MDG_ID(idx);
				SITE_DATA.LOCUS_ID := :LOCUS_ID(idx);
				SITE_DATA.SITE_PRIORITY := :SITE_PRIORITY(idx);
				SITE_DATA.SITE_STATUS := :SITE_STATUS(idx);
				SITE_DATA.SITE_TYPE := :SITE_TYPE(idx);
				SITE_DATA.SITE_ONAIR_DATE := :SITE_ONAIR_DATE(idx);
				SITE_DATA.SITE_LATITUDE := :SITE_LATITUDE(idx);
				SITE_DATA.SITE_LONGITITUDE := :SITE_LONGITITUDE(idx);
				SITE_DATA.SITE_ADDRESS := :SITE_ADDRESS(idx);
				SITE_DATA.SITE_CITY := :SITE_CITY(idx);
				SITE_DATA.SITE_STATE := :SITE_STATE(idx);
				SITE_DATA.SITE_COUNTY := :SITE_COUNTY(idx);
				SITE_DATA.SITE_ZIPCODE := :SITE_ZIPCODE(idx);
				SITE_DATA.SWITCH := :SWITCH(idx);
				SITE_DATA.SITE_MANAGER_ID := :SITE_MANAGER_ID(idx);
				SITE_DATA.SITE_MANAGER_NAME := :SITE_MANAGER_NAME(idx);
				SITE_DATA.SWITCH_MANAGER_ID := :SWITCH_MANAGER_ID(idx);
				SITE_DATA.SWITCH_MANAGER_NAME := :SWITCH_MANAGER_NAME(idx);
				SITE_DATA.SITE_TECHID := :SITE_TECHID(idx);
				SITE_DATA.SITE_TECH_NAME := :SITE_TECH_NAME(idx);
				SITE_DATA.LAST_ACTIVITY_TRACKER := :LAST_ACTIVITY_TRACKER(idx);
				SITE_DATA.LAST_UPDATED_BY := :LAST_UPDATED_BY(idx);
				SITE_DATA.MARKET := :MARKET(idx);
				SITE_DATA.SUB_MARKET := :SUB_MARKET(idx);
				SITE_DATA.COMPANY_CODE := :COMPANY_CODE(idx);
				SITE_DATA.TOWER_MANAGED_BY := :TOWER_MANAGED_BY(idx);
				SITE_DATA.TOWER_DAS_VZW_OWNED := :TOWER_DAS_VZW_OWNED(idx);
				SITE_DATA.GROUNDKEEPING_BY_VZW := :GROUNDKEEPING_BY_VZW(idx);
				SITE_DATA.HAS_FIRE_EXTINGUISHER := :HAS_FIRE_EXTINGUISHER(idx);
				SITE_DATA.NUM_OF_EXTINGUISHER := :NUM_OF_EXTINGUISHER(idx);
				
				SITE_DATA_ARRAY(idx) := SITE_DATA;
			end loop;

			for idx1 in 1 .. EQUIPMET_DTLS_COUNT
			loop
				EQUIPMET_DTLS_ARRAY.extend;

				EQUIPMET_DTLS := SITE_EQUIPMENT_DETAIL_TYP(null,null,null,null,null,null, null);

				EQUIPMET_DTLS.SITE_UNID := :SITE_UNID_EQ_DTL(idx1);
				EQUIPMET_DTLS.SITE_UUID := :SITE_UUID_EQ_DTL(idx1);
				EQUIPMET_DTLS.EQUIPMENT_UUID := :EQUIPMENT_UUID(idx1);
				EQUIPMET_DTLS.EQUIPMENT_UNID := :EQUIPMENT_UNID(idx1);
				EQUIPMET_DTLS.EQUIPMENT_TYPE := :EQUIPMENT_TYPE(idx1);
				EQUIPMET_DTLS.IS_EQUIPMENT_AVAILABLE := :IS_EQUIPMENT_AVAILABLE(idx1);
				EQUIPMET_DTLS.LAST_UPDATED_BY := :LAST_UPDATED_BY_EQ_DTL(idx1);
				
				EQUIPMET_DTLS_ARRAY(idx1) := EQUIPMET_DTLS;
			end loop;

			for idx in 1 .. EQUIPMENT_ATTR_DATA_COUNT
			loop
				EQUIPMENT_ATTR_DATA_ARRAY.extend;

				EQUIPMENT_ATTR_DATA := SITE_EQUIPMENT_INFO_TYP(null,null,null,null,null, null, null);

				EQUIPMENT_ATTR_DATA.SITE_UNID := :SITE_UNID_EQ_INFO(idx);
				EQUIPMENT_ATTR_DATA.SITE_UUID := :SITE_UUID_EQ_INFO(idx);
				EQUIPMENT_ATTR_DATA.EQUIPMENT_UNID := :EQUIPMENT_UNID_EQ_INFO(idx);
				EQUIPMENT_ATTR_DATA.EQUIPMENT_UUID := :EQUIPMENT_UUID_EQ_INFO(idx);
				EQUIPMENT_ATTR_DATA.EQUIPMENT_ATTRIBUTE_NAME := :EQUIPMENT_ATTRIBUTE_NAME(idx);
				EQUIPMENT_ATTR_DATA.EQUIPMENT_ATTRIBUTE_VALUE := :EQUIPMENT_ATTRIBUTE_VALUE(idx);
				EQUIPMENT_ATTR_DATA.LAST_UPDATED_BY := :LAST_UPDATED_BY_EQ_INFO(idx);

				EQUIPMENT_ATTR_DATA_ARRAY(idx) := EQUIPMENT_ATTR_DATA;
			end loop;
			
			SITE_INFO_DTL_CREATOR(SITE_DATA_ARRAY, EQUIPMET_DTLS_ARRAY, EQUIPMENT_ATTR_DATA_ARRAY, RESULT_MSG=>:RESULT_MSG);
	  	END;`,
	'getLockUnlockSeqid': 'select SECTOR_REQ_UNQ_ID_SEQ.nextval from DUAL',
	'updateLockReqStatusData': `update sector_lock_unlock_request set request_comments=:comments, REQUEST_STATUS=:status, last_updated_by=:source, last_update_date=systimestamp where site_unid=:site_unid and LOCK_UNLOCK_REQUEST_ID=:req_id`,
	'updateLockReqStatusIOPData': `update sector_lock_unlock_request set request_comments=:comments, REQUEST_STATUS=:status, last_updated_by=:source, last_update_date=systimestamp, NON_SERVICE_IMPACTING =:nsa, IS_AUTO =:isAuto where site_unid=:site_unid and LOCK_UNLOCK_REQUEST_ID=:req_id `,
	'insertLockRequestData': `insert into sector_lock_unlock_request (SECTOR_REQ_UNQ_ID,SECTOR_REQUEST_TYPE,WORK_REQUEST_TYPE,SITE_TYPE,SITE_NAME,WORK_ORDER_ID,WORK_TYPE,WORK_INFO,SITE_UNID,SWITCH_UNID,MARKET,SUB_MARKET,INCLUDE_WORK_INFO,DESCRIPTION,GC_TECH_ID,GC_USER_ID,VENDOR_NAME,VENDOR_COMPANY,VENDOR_PHONE,VENDOR_EMAIL,ENODEB_ID,SECTOR,CARRIER,RADIO,NOTIFY_ADDRESS,LOCK_UNLOCK_REQUEST_ID,REQUEST_COMMENTS,REQUEST_SOURCE,REQUEST_STATUS,CREATED_DATE,CREATED_BY,LAST_UPDATED_BY,LAST_UPDATE_DATE, NON_SERVICE_IMPACTING, IS_AUTO, VENDOR_ID, REPLACE_ANTENNA_WORK, VENDOR_MDG_ID, NODE_VENDOR) values (:SECTOR_REQ_UNQ_ID, :SECTOR_REQUEST_TYPE, :WORK_REQUEST_TYPE, :SITE_TYPE,:SITE_NAME, :WORK_ORDER_ID, :WORK_TYPE, :WORK_INFO, :SITE_UNID, :SWITCH_UNID, :MARKET, :SUB_MARKET, :INCLUDE_WORK_INFO, :DESCRIPTION, :GC_TECH_ID, :GC_USER_ID, :VENDOR_NAME, :VENDOR_COMPANY, :VENDOR_PHONE, :VENDOR_EMAIL, :ENODEB_ID, :SECTOR, :CARRIER, :RADIO, :NOTIFY_ADDRESS, :LOCK_UNLOCK_REQUEST_ID,null, :SOURCE, :REQUEST_STATUS, systimestamp, :CREATED_BY, null, null, :NON_SERVICE_IMPACTING, :IS_AUTO, :VENDOR_ID, :REPLACE_ANTENNA_WORK, :VENDOR_MDG_ID, :NODE_VENDOR)`,
	'getSiteDatainVPDB': 'select * from sector_lock_unlock_request where site_unid=:unid',
	'getLockRefData': 'select * from sector_lock_ref',
	'getReqIdDatafromVP': 'select * from sector_lock_unlock_request where lock_unlock_request_id=:id',
	'updateReqIdDatainVP': 'update sector_lock_unlock_request set request_status=:status, request_source=:source, last_update_date=systimestamp where SECTOR_REQ_UNQ_ID=:unq_id',
	'updateIsVendorTrainedParam': 'update VENDOR_USER_INFO set IS_VENDOR_TRAINED=:IS_VENDOR_TRAINED, LAST_UPDATED_BY=:OPSTRACKER_USERID,LAST_UPDATED_DATE=systimestamp where OPSTRACKER_USERID=:OPSTRACKER_USERID',
	'getSyncedSitesInfo': `select a.*,d.* from SITE_INFO_TBL a LEFT OUTER JOIN ( select b.EQUIPMENT_TYPE,b.SITE_UUID,c.* from SITE_EQUIPMENT_DETAIL_TBL b, 
		SITE_EQUIPMENT_INFO_TBL c where b.EQUIPMENT_TYPE=:pmType and b.EQUIPMENT_UUID = c.EQUIPMENT_UUID) d on d.SITE_UUID=a.SITE_UUID 
		where a.sub_market=:submarket`,
	'getSyncedPoleInfo': `select a.*,b.EQUIPMENT_TYPE,b.SITE_UUID,c.* from site_info_tbl a , SITE_EQUIPMENT_DETAIL_TBL b, SITE_EQUIPMENT_INFO_TBL c
where a.site_uuid=b.site_uuid and a.sub_market=:submarket and  b.EQUIPMENT_TYPE='POLE' and b.EQUIPMENT_UUID = c.EQUIPMENT_UUID
and b.SITE_UUID=a.SITE_UUID`,
	'getMgrEmailInfo': `select count(*) as COUNT,vl.pm_list_id, vpi.PM_ITEM_STATUS,vl.manager_email, vl.PO_NUM, vl.pm_list_name, vl.VENDOR_NAME,vtr.PM_TYPE_NAME from vendorpm_list vl, vendorpm_list_item_iop vpi, VENDORPM_TYPE_REF vtr
 where vl.pm_list_id=vpi.pm_list_id and vpi.INCLUDED_IN_PMLIST='Y' and vl.buyer_id=vl.manager_id and vl.PM_TYPE_ID=vtr.pm_type_id and vpi.PM_ITEM_STATUS in ('COMPLETED')
 group by vpi.PM_ITEM_STATUS,vl.PO_NUM,vl.pm_list_id, vl.pm_list_name,vl.VENDOR_NAME,vtr.PM_TYPE_NAME,vl.manager_email`,
	'getGO95DeviationsRefData': 'select * from go95_insp_deviation_ref',
	'insertGO95AttributesValues': `DECLARE
			INSP_DATA GO95_INSPECTION_RSLT_TYP;
			DEVTN_DATA GO95_INSP_DEVIATION_DETL_TYP;

			INSP_DATA_ARRAY GO95_INSPECTION_RSLT_TYP_ARR;
			DEVTN_DATA_ARRAY GO95_INSP_DEVTN_DETL_TYP_ARR;

			INSP_DATA_COUNT integer := 0;
			DEVTN_DATA_COUNT integer := 0;
			
		BEGIN

			INSP_DATA_COUNT := :INSP_ITEMCOUNT;
			DEVTN_DATA_COUNT := :DEV_ITEMCOUNT;

			INSP_DATA_ARRAY := GO95_INSPECTION_RSLT_TYP_ARR();
			DEVTN_DATA_ARRAY := GO95_INSP_DEVTN_DETL_TYP_ARR();

			for idx in 1 .. INSP_DATA_COUNT
			loop
				INSP_DATA_ARRAY.extend;

				INSP_DATA := GO95_INSPECTION_RSLT_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null);
				
				INSP_DATA.PM_LIST_ID := :PM_LIST_ID(idx);
				INSP_DATA.PM_LIST_ITEM_ID := :PM_LIST_ITEM_ID(idx);
				INSP_DATA.POLE_UNID := :POLE_UNID(idx);
				INSP_DATA.INSPECTION_UNID := :INSPECTION_UNID(idx);
				INSP_DATA.INSP_TYPE := :INSP_TYPE(idx);
				INSP_DATA.INSP_STATUS := :INSP_STATUS(idx);
				INSP_DATA.INSP_COMPLETION_DATE := :INSP_COMPLETION_DATE(idx);
				INSP_DATA.INSP_TECH := :INSP_TECH(idx);
				INSP_DATA.INSP_VENDOR_ID := :INSP_VENDOR_ID(idx);
				INSP_DATA.INSP_COMMENTS := :INSP_COMMENTS(idx);
				INSP_DATA.DEVIATION_FOUND := :DEVIATION_FOUND(idx);
				INSP_DATA.LAST_UPDATED_BY := :LAST_UPDATED_BY_INSP(idx);
				INSP_DATA.OPSTRCK_INSP_UNID := :OPSTRCK_INSP_UNID(idx);
				INSP_DATA.RMV_DEVIATIONS := :RMV_DEVIATIONS(idx);
				
				INSP_DATA_ARRAY(idx) := INSP_DATA;
			end loop;

			for idx in 1 .. DEVTN_DATA_COUNT
			loop
				DEVTN_DATA_ARRAY.extend;

				DEVTN_DATA := GO95_INSP_DEVIATION_DETL_TYP(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);

				DEVTN_DATA.INSPECTION_UNID := :INSPECTION_UNID_DEV(idx);
				DEVTN_DATA.POLE_UNID := :POLE_UNID(idx);
				DEVTN_DATA.DEVIATION_ID := :DEVIATION_ID(idx);
				DEVTN_DATA.DEVIATION_NAME := :DEVIATION_NAME(idx);
				DEVTN_DATA.DEVIATION_OWNBYVZ := :DEVIATION_OWNBYVZ(idx);
				DEVTN_DATA.DEVIATION_STATUS := :DEVIATION_STATUS(idx);
				DEVTN_DATA.OTHER_DEVIATION_OWNERS := :OTHER_DEVIATION_OWNERS(idx);
				DEVTN_DATA.REMEDIATION_LEVEL := :REMEDIATION_LEVEL(idx);
				DEVTN_DATA.DEVIATION_COMMENTS  := :DEVIATION_COMMENTS (idx);
				DEVTN_DATA.REMEDIATION := :REMEDIATION(idx);
				DEVTN_DATA.REMEDIATION_STATUS := :REMEDIATION_STATUS(idx);
				DEVTN_DATA.REMEDIATION_COMMENTS  := :REMEDIATION_COMMENTS (idx);
				DEVTN_DATA.REMEDIATION_ACCPT := :REMEDIATION_ACCPT(idx);
				DEVTN_DATA.REMEDIATION_ACCPT_BY := :REMEDIATION_ACCPT_BY(idx);
				DEVTN_DATA.REMEDIATION_ACCPT_DATE := :REMEDIATION_ACCPT_DATE(idx);
				DEVTN_DATA.LAST_UPDATED_BY := :LAST_UPDATED_BY_DEVI(idx);
				DEVTN_DATA.OPSTRCK_DEVIATION_UNID := :OPSTRCK_DEVIATION_UNID(idx);
				DEVTN_DATA.OPSTRCK_REMEDIATION_UNID := :OPSTRCK_REMEDIATION_UNID(idx);

				DEVTN_DATA_ARRAY(idx) := DEVTN_DATA;
			end loop;
			
			GO95_INSP_RSLT_CREATOR(INSP_DATA_ARRAY, DEVTN_DATA_ARRAY, RESULT_MSG=>:RESULT_MSG);
	  	END;`,
	'getGO95PoleInspectionData': `select gl.*, SUBSTR(vpi.PM_LOCATION_NAME, INSTR(vpi.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME, SUBSTR(vpi.PM_LOCATION_NAME,0,INSTR(vpi.PM_LOCATION_NAME, '^')-1) SITE_ID,vpi.pm_list_id pm_list_id_vpi,vpi.pm_list_item_id pm_list_item_id_vpi,vpi.PM_LOCATION_UNID,
	vpi.PS_LOCATION_ID,vpi.PM_LOCATION_ONAIR_DATE,vpi.pm_cost,vpi.PM_ITEM_START_DATE,vpi.SWITCH_NAME,vpi.FIELDENGINEER,
	vpi.PM_ITEM_DUE_DATE,vpi.PM_ITEM_STATUS,vpi.PM_ITEM_COMPLETED_DATE,vpi.COMPLETED_BY,vpi.LOCATION_PRIORITY,vpi.PO_ITEM_ID,vpi.SCHEDULED_DATE,vpi.EQUIPMENT_UNID,vpi.FIRE_ZONE_SECTOR,vpi.INSPECTION_TYPE
  from vendorpm_list_item_iop vpi left outer join 
 (select gs.*,gm.rownumber from (SELECT REMEDIATION_LEVEL,INSPECTION_UNID,DEVIATION_ID,rownumber FROM (SELECT REMEDIATION_LEVEL,INSPECTION_UNID ,DEVIATION_ID, 
 ROW_NUMBER() OVER (PARTITION BY INSPECTION_UNID ORDER BY  REMEDIATION_LEVEL DESC ) AS rownumber FROM 
 GO95_INSP_DEVIATION_DETAILS) d WHERE d.rownumber < 3) gm left join 
 (select gi.INSP_TYPE,gi.inspection_unid,gi.INSP_STATUS,gi.INSP_COMPLETION_DATE,gi.DEVIATION_FOUND,gi.INSP_TECH,gi.pm_list_id,gi.pm_list_item_id,
 gi.OPSTRCK_INSP_UNID,gi.INSP_VENDOR_ID,gi.INSP_COMMENTS,gd.REMEDIATION_COMMENTS,gd.OPSTRCK_DEVIATION_UNID,gd.OPSTRCK_REMEDIATION_UNID,
 gd.REMEDIATION_LEVEL,gd.DEVIATION_ID,gd.DEVIATION_NAME,gd.DEVIATION_OWNBYVZ,gd.DEVIATION_COMMENTS,gd.DEVIATION_STATUS,gd.OTHER_DEVIATION_OWNERS,gd.REMEDIATION,gd.REMEDIATION_STATUS,
 gd.REMEDIATION_ACCPT,gd.REMEDIATION_ACCPT_DATE,gd.REMEDIATION_ACCPT_BY from 
 GO95_INSP_DEVIATION_DETAILS gd, GO95_INSPECTION_RSLT_SMRY gi
where  gi.INSPECTION_UNID=gd.INSPECTION_UNID  and gi.pm_list_id in (:pmListId)) gs on gm.REMEDIATION_LEVEL=gs.REMEDIATION_LEVEL where 
gm.inspection_unid=gs.inspection_unid and gm.DEVIATION_ID = gs.deviation_id) gl
 on (gl.pm_list_id=vpi.pm_list_id and vpi.PM_LIST_ITEM_ID = gl.PM_LIST_ITEM_ID) where vpi.pm_list_id in (:pmListId) and vpi.included_in_pmList='Y' `,
	'getGO95CompletedInspectionData': `select gi.*,gd.* from VENDOR_INSPECTION_RSLT_SMRY gi, VENDOR_INSPECTION_DETAILS gd where
 gi.INSPECTION_UNID=gd.INSPECTION_UNID and gi.pm_list_item_id=:pmListItemId`,
	'getNotifications': `select * from VP_NOTIFICATIONS WHERE NOTIFY_TYPE=:category`,
	'getCountyListForSubMarket': 'select distinct upper(site_county) as COUNTY from SITE_INFO_TBL where upper(SUB_MARKET)=:subMarket',
	'getGo95PlannerItemsCount': ` select count(distinct vpi.pm_list_item_id) as count
  from vendorpm_list_item_iop vpi, GO95_INSPECTION_RSLT_SMRY gi, GO95_INSP_DEVIATION_DETAILS gd,VENDORPM_LIST VP where  
  gi.pm_list_id=vpi.pm_list_id and vpi.PM_LIST_ITEM_ID = gi.PM_LIST_ITEM_ID  and vp.pm_list_id=vpi.pm_list_id
  and vpi.EQUIPMENT_UNID=gi.pole_unid
  and gd.INSPECTION_UNID = gi.INSPECTION_UNID and gd.DEVIATION_STATUS ='CONFIRMED'
  and gd.REMEDIATION_STATUS in ('NEW','VZ ASSIGNED','IN PROGRESS', 'REOPEN', 'VENDOR DECLINED')
 and vpi.included_in_pmList='Y' and upper(VP.SUB_MARKET) = :sub_market`,

	'getGO95PlannerList': `select VP.SUB_MARKET,gi.inspection_unid,gi.INSP_STATUS,gi.pole_unid,gi.LAST_UPDATED_DATE,min(gd.last_updated_date) as ACCEPTED_DATE,
  vpi.pm_list_id,vpi.pm_list_item_id,vpi.PM_LOCATION_UNID,
	vpi.PS_LOCATION_ID,vpi.pm_cost,vpi.FIELDENGINEER_id, vpi.location_manager_id,
  SUBSTR(vpi.PM_LOCATION_NAME, INSTR(vpi.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME,
  SUBSTR(vpi.PM_LOCATION_NAME,0,INSTR(vpi.PM_LOCATION_NAME, '^')-1) SITE_ID,
	vpi.PM_ITEM_DUE_DATE,vpi.PM_ITEM_STATUS,vpi.PM_ITEM_COMPLETED_DATE,vpi.COMPLETED_BY,vpi.FIRE_ZONE_SECTOR,vpi.INSPECTION_TYPE
  from vendorpm_list_item_iop vpi, GO95_INSPECTION_RSLT_SMRY gi, GO95_INSP_DEVIATION_DETAILS gd, VENDORPM_LIST VP  where  
  gi.pm_list_id=vpi.pm_list_id and vpi.PM_LIST_ITEM_ID = gi.PM_LIST_ITEM_ID and vp.pm_list_id=vpi.pm_list_id and
  vpi.EQUIPMENT_UNID=gi.pole_unid and gd.INSPECTION_UNID=gi.INSPECTION_UNID
  and gi.INSP_STATUS in ('REMEDIATION_PENDING') and gd.DEVIATION_STATUS='CONFIRMED'
  and upper(VP.SUB_MARKET) = :sub_market
 and vpi.included_in_pmList='Y' group by 
 VP.SUB_MARKET,gi.inspection_unid,gi.INSP_STATUS,gi.pole_unid,gi.LAST_UPDATED_DATE, 
  vpi.pm_list_id,vpi.pm_list_item_id,vpi.PM_LOCATION_UNID,
	vpi.PS_LOCATION_ID,vpi.pm_cost,vpi.FIELDENGINEER_id, vpi.location_manager_id,
  vpi.PM_LOCATION_NAME,vpi.PM_ITEM_DUE_DATE,vpi.PM_ITEM_STATUS,vpi.PM_ITEM_COMPLETED_DATE,vpi.COMPLETED_BY,vpi.FIRE_ZONE_SECTOR,vpi.INSPECTION_TYPE`,
	'getGO95AuditData': 'select * from go95_insp_audit_history where pm_list_item_id=:id order by last_updated_date DESC',
	'getPMTypesRefConfigData': `select * from VENDORPM_TYPE_REF_CONFIG where pm_type_id = :id`,
	'getGO95PSEmailNotifyData': `select b.NEW_TOTAL_COST,b."NEW_TOTAL_COST"-a.PS_COST as "DIFF_COST",a.* from 
  (select pm_List_id,market, line,schedule,FIRE_ZONE_SECTOR,pm_item_action as "PM_ACTION",sum(pm_cost) as "PM_COST", ps_cost ,ACTIVTY_TRACKER,RECEIVED_QTY, PO_BU,PM_TYPE, VENDOR_NAME,VENDOR, BUYER_ID, BUYER_NAME, MANAGER_NAME,  PO#, PO_REF, PM_LOCATION_NAME, Price, DUE_DATE,  ITEM_ID, PS_LOCATION_ID,  PROJECTID, COST_CENTER, PRODUCT_ID,  EMAIL_DISTRO
	from GO95_NOTIFYPO_VIEW group by pm_List_id,market, line,schedule,pm_item_action, ps_cost ,fire_zone_sector,ACTIVTY_TRACKER,RECEIVED_QTY, PO_BU, PM_TYPE,VENDOR_NAME,VENDOR, BUYER_ID, BUYER_NAME, MANAGER_NAME,  PO#, PO_REF, PM_LOCATION_NAME, Price, DUE_DATE,  ITEM_ID, PS_LOCATION_ID,  PROJECTID, COST_CENTER, PRODUCT_ID,  EMAIL_DISTRO
	order by pm_list_id, line) a,
(select sum(pm_cost) as "NEW_TOTAL_COST", pm_list_id, FIRE_ZONE_SECTOR from vendorpm_list_item_iop where INCLUDED_IN_PMLIST='Y' and pm_list_id in
(SELECT DISTINCT pm_list_id FROM GO95_NOTIFYPO_VIEW) group by FIRE_ZONE_SECTOR, pm_list_id) b
where  a.pm_list_id=b.pm_list_id and a.fire_zone_sector = b.fire_zone_sector`,
	'getPoBuSitesWithCompanyCodes': 'select * from vendorpm_site_cmpny_code_ref where current_pobu in (',
	'go95PollFlagsUpdation': `DECLARE
			ROW_DATA VENDORPO_SYNC_RSLT_TYP;
			TABLE_DATA_ARRAY VENDORPO_SYNC_RSLT_TYP_ARR;
			ITEMCO integer := 0;
			
		BEGIN

			ITEMCO := :ITEMCOUNT;
			TABLE_DATA_ARRAY:= VENDORPO_SYNC_RSLT_TYP_ARR();

			for idx in 1 .. ITEMCO
			loop
				TABLE_DATA_ARRAY.extend;

				ROW_DATA := VENDORPO_SYNC_RSLT_TYP(null, null, null, null, null, null);

				ROW_DATA.PM_LIST_ID:= :PM_LIST_ID(idx);
				ROW_DATA.UPDATE_TYPE:= :TYPE(idx);
				ROW_DATA.RECV_COST:= :RECV_COST(idx);
				ROW_DATA.FIRE_TIER:= :TIER(idx);
				ROW_DATA.LINE:= :LINE(idx);
				ROW_DATA.PM_COST:= :PM_COST(idx);

				TABLE_DATA_ARRAY(idx) := ROW_DATA;
			end loop;

			:RESULT_MSG := VPM_BULK_PM_CREATOR.SYNC_PO_RSLT (TABLE_DATA_ARRAY);
	  	END;`,
	'insertInspectionAttributesValues': `DECLARE
			INSP_DETAIL_DATA VENDOR_INSPECTION_DTL_TYP;
			INSP_SMRY_DATA VENDOR_INSPECTION_SMRY_TYP;

			INSP_DETAILS_ARRAY VENDOR_INSPECTION_DTL_TYP_ARR;
			INSP_SMRY_ARRAY VENDOR_INSPECTION_SMRY_TYP_ARR;
            INSP_DEL_STR VARCHAR2(500):=null;
			INSP_DETAILS_COUNT integer := 0;
			INSP_SMRY_COUNT integer := 0;
			
		BEGIN

			INSP_DETAILS_COUNT := :INSP_DETAILS_ITEMCOUNT;
			INSP_SMRY_COUNT := :INSP_SMRY_ITEMCOUNT;

			INSP_DETAILS_ARRAY := VENDOR_INSPECTION_DTL_TYP_ARR();
			INSP_SMRY_ARRAY := VENDOR_INSPECTION_SMRY_TYP_ARR();
			INSP_DEL_STR := :INSP_DETAIL_DEL_STR;
			for idx in 1 .. INSP_DETAILS_COUNT
			loop
				INSP_DETAILS_ARRAY.extend;

				INSP_DETAIL_DATA := VENDOR_INSPECTION_DTL_TYP(null,null,null,null,null,null,null,null,null,null);
				
				INSP_DETAIL_DATA.INSPECTION_UNID := :INSPECTION_DTL_UNID(idx);
				INSP_DETAIL_DATA.EQUIPMENT_UNID := :EQUIPMENT_DTL_UNID(idx);
				INSP_DETAIL_DATA.ATTRIBUTE_ID := :ATTRIBUTE_ID(idx);
				INSP_DETAIL_DATA.ATTRIBUTE_NAME := :ATTRIBUTE_NAME(idx);
				INSP_DETAIL_DATA.ATTRIBUTE_VALUE := :ATTRIBUTE_VALUE(idx);
				INSP_DETAIL_DATA.ATTRIBUTE_CATEGORY := :ATTRIBUTE_CATEGORY(idx);
				INSP_DETAIL_DATA.ATTRIBUTE_SUBCATEGORY := :ATTRIBUTE_SUBCATEGORY(idx);
				INSP_DETAIL_DATA.ATTRIBUTE_FIELDS := :ATTRIBUTE_FIELDS(idx);
				INSP_DETAIL_DATA.ATTRIBUTE_COMMENTS := :ATTRIBUTE_COMMENTS(idx);
				INSP_DETAIL_DATA.LAST_UPDATED_BY := :LAST_UPDATED_BY_DTL(idx);
				
				INSP_DETAILS_ARRAY(idx) := INSP_DETAIL_DATA;
			end loop;

			for idx in 1 .. INSP_SMRY_COUNT
			loop
				INSP_SMRY_ARRAY.extend;

				INSP_SMRY_DATA := VENDOR_INSPECTION_SMRY_TYP(null,null,null,null,null,null,null,null,null,null,null,null);

				INSP_SMRY_DATA.PM_LIST_ID := :PM_LIST_ID(idx);
				INSP_SMRY_DATA.PM_LIST_ITEM_ID := :PM_LIST_ITEM_ID(idx);
				INSP_SMRY_DATA.SITE_UNID := :SITE_UNID(idx);
				INSP_SMRY_DATA.EQUIPMENT_UNID := :EQUIPMENT_UNID(idx);
				INSP_SMRY_DATA.EQUIPMENT_TYPE := :EQUIPMENT_TYPE(idx);
				INSP_SMRY_DATA.INSPECTION_UNID := :INSPECTION_UNID(idx);
				INSP_SMRY_DATA.OPSTRACKER_UNID := :OPSTRACKER_UNID(idx);
				INSP_SMRY_DATA.INSP_STATUS := :INSP_STATUS(idx);
				INSP_SMRY_DATA.INSP_COMPLETED_BY := :INSP_COMPLETED_BY(idx);
				INSP_SMRY_DATA.INSP_COMPLETED_DATE := :INSP_COMPLETED_DATE(idx);
				INSP_SMRY_DATA.INSP_COMMENTS := :INSP_COMMENTS(idx);
				INSP_SMRY_DATA.LAST_UPDATED_BY := :LAST_UPDATED_BY(idx);

				INSP_SMRY_ARRAY(idx) := INSP_SMRY_DATA;
			end loop;
			
			VENDOR_INSP_RSLT_CREATOR(INSP_SMRY_ARRAY, INSP_DETAILS_ARRAY,INSP_DEL_STR, RESULT_MSG=>:RESULT_MSG);
	  	END;`,
	'syncMismatchedSites': `DECLARE
			ROW_DATA MISMATCH_SYNC_DATA_TYP;
			TABLE_DATA_ARRAY MISMATCH_SYNC_DATA_TYP_ARR;
			ITEMCO integer := 0;
			
		BEGIN

			ITEMCO := :ITEMCOUNT;
			TABLE_DATA_ARRAY:= MISMATCH_SYNC_DATA_TYP_ARR();

			for idx in 1 .. ITEMCO
			loop
				TABLE_DATA_ARRAY.extend;

				ROW_DATA := MISMATCH_SYNC_DATA_TYP(null, null, null, null, null, null);

				ROW_DATA.LOCATION_UNID:= :LOCATION_UNID(idx);
				ROW_DATA.PS_LOCATION_ID:= :PS_LOCATION_ID(idx);
				ROW_DATA.LOCATION_NAME:= :LOCATION_NAME(idx);
				ROW_DATA.LOCATION_ID:= :SITE_ID(idx);
				ROW_DATA.COMPANY_CODE:= :COMPANY_CODE(idx);
				ROW_DATA.LAST_UPDATED_BY:= :LAST_UPDATED_BY(idx);

				TABLE_DATA_ARRAY(idx) := ROW_DATA;
			end loop;

			SITE_SYNC_MISMATCH_DATA(MSMCH_DATA_TYP => TABLE_DATA_ARRAY, RESULT_MSG=>:RESULT_MSG);
	  	END;`,
	'getCompletedTowerInspectionData': `select vps.PM_LIST_ITEM_ID,viop.PO_ITEM_ID,VPS.PM_LIST_ID,vps.LINE,vps.MDG_ID, vps.SCHEDULE,SUBSTR(vps.PM_LOCATION_NAME, INSTR(vps.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME,SUBSTR(vps.PM_LOCATION_NAME,0,INSTR(vps.PM_LOCATION_NAME, '^')-1) PM_SITE_ID, viop.PM_LOCATION_UNID,viop.PS_LOCATION_ID,viop.MDG_ID,viop.LOCATION_MANAGER, viop.LOCATION_MANAGER_ID, viop.FIELDENGINEER, viop.FIELDENGINEER_ID,viop.PM_COST, viop.PM_ITEM_START_DATE, viop.PM_ITEM_DUE_DATE, viop.PM_ITEM_STATUS, viop.PM_ITEM_COMPLETED_DATE, viop.COMPLETED_BY,viop.EQUIPMENT_UNID,viop.SCHEDULED_DATE,
 vsmry.EQUIPMENT_TYPE,vsmry.OPSTRACKER_UNID, vsmry.INSP_COMMENTS,vsmry.INSP_STATUS, vsmry.INSP_COMPLETED_BY,
vdtls.*
from vendorpm_List_item_iop viop, vendorpm_List_item_ps vps, VENDOR_INSPECTION_DETAILS vdtls, VENDOR_INSPECTION_RSLT_SMRY vsmry where 
viop.pm_List_id=vps.pm_List_id and vps.pm_List_id=vsmry.PM_LIST_ID and vps.pm_list_item_id=vsmry.PM_LIST_ITEM_ID and viop.PM_LOCATION_UNID=vps.PM_ITEM_UNID 
and
vsmry.INSPECTION_UNID=vdtls.INSPECTION_UNID and vsmry.PM_LIST_ID=:pmListId and vsmry.PM_LIST_ITEM_ID=:pmListItemId`,
	'getTowerPlannerData': `select vp.pm_list_name,vp.SUB_MARKET,vp.pm_type_id,vp.PS_ITEM_ID,vp.PO_NUM,vp.PM_LIST_STATUS,vp.PO_STATUS,vp.S4_PO_STATUS,vp.BUYER_ID,vp.VENDOR_ID,vp.VENDOR_NAME,vps.PM_LIST_ITEM_ID,VPS.PM_LIST_ID,vps.LINE, vps.SCHEDULE,
SUBSTR(vps.PM_LOCATION_NAME, INSTR(vps.PM_LOCATION_NAME, '^') +1) PM_LOCATION_NAME,SUBSTR(vps.PM_LOCATION_NAME,0,INSTR(vps.PM_LOCATION_NAME, '^')-1) PM_SITE_ID, viop.PM_LOCATION_UNID,viop.PS_LOCATION_ID,viop.LOCATION_MANAGER, viop.LOCATION_MANAGER_ID,
viop.FIELDENGINEER, viop.FIELDENGINEER_ID,viop.PM_COST, viop.PM_ITEM_START_DATE, viop.PM_ITEM_DUE_DATE, viop.PM_ITEM_STATUS, vps.PM_ITEM_COMPLETED_DATE, viop.COMPLETED_BY,
viop.EQUIPMENT_UNID,viop.SCHEDULED_DATE, vsmry.EQUIPMENT_TYPE,vsmry.OPSTRACKER_UNID
from vendorpm_list vp,vendorpm_List_item_iop viop, vendorpm_List_item_ps vps, VENDOR_INSPECTION_RSLT_SMRY vsmry,VENDOR_INSPECTION_DETAILS vdtls where vp.pm_list_id=viop.pm_list_id and
viop.pm_List_id=vps.pm_List_id and vps.pm_List_id=vsmry.PM_LIST_ID and vps.pm_list_item_id=vsmry.PM_LIST_ITEM_ID and viop.PM_LOCATION_UNID=vps.PM_ITEM_UNID 
and viop.EQUIPMENT_UNID=vsmry.EQUIPMENT_UNID and vsmry.INSP_STATUS != 'REMEDIATION_COMPLETED' and vps.PM_ITEM_STATUS in ('COMPLETED','RESUBMITTED','ACCEPTED','RECEIVED','INVOICED','CLOSED') and (vsmry.INSPECTION_UNID=vdtls.INSPECTION_UNID 
and vdtls.ATTRIBUTE_NAME='Remediation Required?' and vdtls.ATTRIBUTE_VALUE='YES') and upper(vp.SUB_MARKET)=:sub_market`,
	'getPOBUInfo': 'select po_bu from VENDORPM_PO_BU_REF where upper(SUB_MARKET) = :submarket',
	'getTrainingMaterial': "select * from training_material_ref where training_materialenabled='YES'",
	'getTrainingExceptERP': "select * from training_material_ref where training_materialenabled='YES' and training_name not in ('1ERP Training Guide')",
	'getSubMarketandUnidByItemId': ' select vl.pm_list_id, vl.MARKET,vl.MANAGER_ID, vl.SUB_MARKET, vps.PM_ITEM_UNID from vendorpm_list vl, VENDORPM_LIST_ITEM_PS vps where vl.pm_list_id=vps.pm_list_id and vps.PM_LIST_ITEM_ID in (',
	'getToBeVZReviewedPMlists': `select distinct pm_list_id from VENDORPM_LIST_ITEM_IOP where PM_ITEM_DUE_DATE != SCHEDULED_DATE and SCHEDULED_DATE is not null and INCLUDED_IN_PMLIST='Y' 
and  pm_list_id in (select pm_list_id from VENDORPM_LIST where pm_list_status in ('DRAFT_REV','DRAFT','PENDING' ,'PENDING_REV','PARTIALCOMPLETED', 'PARTIALCOMPLETED_REV') and  pm_list_year=:pmListYear  and IS_VENDOR_REQUESTED != 'Y' and upper(market)= :market and upper(sub_market)=:sub_market)`,
	'getPendingVendorActionPMlists': `select distinct pm_list_id from VENDORPM_LIST_ITEM_IOP where PM_ITEM_DUE_DATE != SCHEDULED_DATE and SCHEDULED_DATE is not null and INCLUDED_IN_PMLIST='Y' 
and  pm_list_id in (select pm_list_id from VENDORPM_LIST where pm_list_status in ('DRAFT_DD','DRAFT','PENDING' ,'PENDING_DD','PARTIALCOMPLETED', 'PARTIALCOMPLETED_DD')  and IS_VENDOR_REQUESTED != 'Y' and vendor_id=:vendorId and pm_list_year=:pmlistYear)`,
	'getMismatchedSiteToSyncup': `select distinct PM_LOCATION_UNID,PM_LOCATION_NAME, PS_LOCATION_ID from vendorpm_list_item_iop where pm_list_id in (
select pm_list_id from vendorpm_list where pm_list_status='MISMATCHED' and pm_list_year=:year and manager_id=:mgrId) group by PM_LOCATION_UNID,PM_LOCATION_NAME, PS_LOCATION_ID`,
	'getSiteEquipmentStatusInfo': `select distinct st.site_unid, st.PS_LOCATION_ID,st.SITE_MANAGER_ID,sed.EQUIPMENT_TYPE from  SITE_EQUIPMENT_DETAIL_TBL sed, SITE_INFO_TBL st where 
 sed.SITE_UUID=st.SITE_UUID and sed.EQUIPMENT_TYPE in ('HVAC', 'GENERATOR') and sed.IS_EQUIPMENT_AVAILABLE='Y' and st.site_unid in (`,
	'updateVendorUserProfile': 'update VENDOR_USER_INFO set IS_ISSO_REG=:IS_ISSO_REG, ISSO_USERID=:ISSO_USERID,LAST_UPDATED_BY=:LAST_UPDATED_BY,LAST_UPDATED_DATE=systimestamp where OPSTRACKER_USERID=:OPSTRACKER_USERID',
	'updateUserStatus': `update VENDOR_USER_INFO set USER_STATUS='Active',LAST_UPDATED_BY=:LAST_UPDATED_BY,LAST_UPDATED_DATE=systimestamp where OPSTRACKER_USERID=:OPSTRACKER_USERID`,
	'insertVendorUserProfile': `insert into VENDOR_USER_INFO (CONTACT_UNID, EMAIL_ADDRESS,FIRST_NAME,LAST_NAME,LAST_UPDATED_BY,LAST_UPDATED_DATE,OPSTRACKER_USERID,PHONE_NUMBER,
VENDOR_ID,VENDOR_ROLE,TITLE) values (:CONTACT_UNID,:EMAIL_ADDRESS,:FIRST_NAME,:LAST_NAME,:LAST_UPDATED_BY,systimestamp,
:OPSTRACKER_USERID,:PHONE_NUMBER,:VENDOR_ID,:VENDOR_ROLE,:TITLE)`,
	'getProjsDelete': `delete  from PROJECT_DETAILS`,
	'getUsersForVendor': 'select * from VNDR_USR_INFO_VIEW  where vendor_id = :vendorId',
	'updateExpTime': "update VENDOR_REG_INVITE set INVITE_EXP_TIME=:INVITE_EXP_TIME,LAST_UPDATED_TIME=SYSTIMESTAMP,LAST_UPDATED_BY=:LAST_UPDATED_BY where USER_UUID in ( select user_uuid from VENDOR_USER_INFO where IS_ISSO_REG='N' and OPSTRACKER_USERID=:userId)",
	'sendUserActivationInvite': `select * from VNDR_USR_INFO_VIEW  where IS_ISSO_REG='N' and INVITE_EXP_TIME> SYSTIMESTAMP `,
	'resetUserActivationInvite': "update VENDOR_REG_INVITE set INVITE_UNID=:uuid,INVITE_EXP_TIME=systimestamp+interval '5' day,LAST_UPDATED_TIME=systimestamp where USER_UUID in ( select user_uuid from VENDOR_USER_INFO where IS_ISSO_REG='N' and OPSTRACKER_USERID=:userId) ",
	'getUserInfo': `select users.*, c.VENDOR_NAME, c.VENDOR_SPONSORID, c.VENDOR_SPONSER_EMAIL, c.IS_VPAUTO_ENABLED, c.VENDOR_REGION, c.VENDOR_AREA, c.VENDOR_CATEGORY, c.IS_VENDOR_DISABLED, c.VENDOR_MDGID, c.IS_PRICING_MATRIX, c.IS_GROUP_VISIBILITY, c.VENDOR_SERVICE_EMAIL, c.SMALLCELL_PRICING_MATRIX, c.INCENTIVE_ELIGIBLE from 
(select a.* from VENDOR_USER_INFO a, VENDOR_REG_INVITE b where a.USER_UUID=b.USER_UUID and (b.INVITE_UNID=:inviteId or upper(a.ISSO_USERID)=upper(:userId) or upper(a.EMAIL_ADDRESS)=upper(:emailID)) ) users
left outer join VENDOR_COMPANY_REF c on users.VENDOR_ID=c.VENDOR_ID`,
'getRelatedVendors': ` select (c.vendor_name || ' - ' ||  ' (' || c.vendor_category) || ')' as "display", 
(c.vendor_id || '¤' || c.vendor_service_email || '¤' || c.vendor_uuid || '¤' || c.vendor_mdgid) as "value" 
from VENDOR_COMPANY_REF c where upper(c.vendor_name) like '%' || upper(:keyword) || '%'`,
'getRelatedUsers': ` select (users.last_name ||  ', ' || users.first_name || ' (' || users.opstracker_userid || ') - ' || c.vendor_name) as "display", 
(users.contact_unid || '¤USER¤' || users.vendor_id || '¤' || c.vendor_name || '¤' || c.vendor_uuid) as "value" 
from VENDOR_USER_INFO users left outer join VENDOR_COMPANY_REF c on users.VENDOR_ID=c.VENDOR_ID where upper(users.first_name) like '%' || upper(:keyword) || '%' or upper(users.last_name) like '%' || upper(:keyword) ||  '%' or upper(users.opstracker_userid) like '%' || upper(:keyword) || '%' or upper(c.vendor_name) like '%' || upper(:keyword)  || '%'`,
'getVendorProfile':`select vendor_id as "vendor_id", vendor_name as "vendor_name", vendor_category as "vendor_category", vendor_area as "area", vendor_region as "region", vendor_service_email as "service_email", vendor_contact_info as "phone", vendor_address as "address",
vendor_city as "city", vendor_state as "state", vendor_zipcode as "zip", is_vendor_disabled as "is_disabled", vendor_uuid as "meta_universalid", created_date as "meta_createddate", created_by as "meta_createdby", last_updated_date as "meta_lastupdatedate", last_updated_by as "meta_lastupdateby",
vendor_peoplesoftid as "peoplesoft_id", vendor_sponsorid as "vendor_sponsor_id", is_group_visibility as "can_see_group", is_pricing_matrix as "pricing_macro_ant_tow", vendor_mdgid as "mdg_id", smallcell_pricing_matrix as "pricing_small_cell" from vendor_company_ref where vendor_id=:vendorId`,
'getWNOUsersInfo':'select * from wno_user_info where email=:emailId',	
'getConfigRefData': `SELECT ATTRIBUTE_NAME,ATTRIBUTE_VALUE,ATTRIBUTE_CATEGORY,ATTRIBUTE_DESCRIPTION FROM CONFIG_REF_TBL WHERE ATTRIBUTE_CATEGORY in ('SNAP','CBAND','HEALTHCHECK','ONCALL-FAST','DISASTER_EVENTS','5GR','MATRIX_VENDOR','ENABLE_AUTO_SLR','1erp-flag','OSW','WEEKEND_EXCEPTION_OSW','fault-codes','UNSCHEDULED_WORK_SPLIT','BID_UNITS_REQUIRE_DOC','esa-flag','OPS_TO_IOP','MOB_BID_UNITS','TROUBLE_BID_UNITS','BANNER_CREATE_SCREENS','VWRS_BANNER_DATE','MINOR_MATERIAL_BID_UNITS','VWRS_INVOICE_AUDIT_FLAG','RMU_INTEGRATION')`,
	'getOswClosureCodes': `Select * from CONFIG_ATTRIBUTE_REF where attribute_category='OSW_CLOSURE_CODES'`,
	'getMarketRefData': `SELECT * FROM VENDOR_USER_MARKET_REF`,
	'getCountGeneratorVendor':`select COUNT(1) count from vendorpm_list where vendor_id=:vendorId and pm_list_year=:year and pm_type_id=1`,
	'getprojectBuildInfo': 'select * from project_build_details where PROJECT_NUMBER = :project_num',
	'submitIssueReport': `insert into VM_ISSUE_REPORT (source, component, task_id, summary, description,  vendor_id, vendor_email, status, assigned_to, created_on, created_by, last_updated_on) 
 values (:source, :component, :task_id, :summary, :description,  :vendor_id, :vendor_email, 'NEW', NULL, SYSTIMESTAMP , :created_by, SYSTIMESTAMP)`,
	'saveUserActivity': `insert into USER_LOGIN_HISTORY (LOGIN_ID,USER_ID,ORIGIN,LOGIN_EMAIL,LOGIN_DTIME,DEVICE_ID,DEVICE_NAME,OS_VERSION,APP_VERSION,SHELL_VERSION,APP_NAME,SERIAL_NUMBER) 
 values (:LOGIN_ID,:USER_ID,:ORIGIN,:LOGIN_EMAIL,SYSTIMESTAMP,:DEVICE_ID,:DEVICE_NAME,:OS_VERSION,:APP_VERSION,:SHELL_VERSION,:APP_NAME,:SERIAL_NUMBER)`,
    'updateVendorCompanyRef': `MERGE INTO VENDOR_COMPANY_REF tgt USING ( 
	SELECT :VENDOR_ID as VENDOR_ID, :VENDOR_NAME as VENDOR_NAME, :VENDOR_CATEGORY as VENDOR_CATEGORY, :VENDOR_AREA as VENDOR_AREA, :VENDOR_REGION as VENDOR_REGION, :VENDOR_PEOPLESOFTID as VENDOR_PEOPLESOFTID, :VENDOR_SERVICE_EMAIL as VENDOR_SERVICE_EMAIL, :VENDOR_CONTACT_INFO as VENDOR_CONTACT_INFO, :VENDOR_ADDRESS as VENDOR_ADDRESS, :VENDOR_CITY as VENDOR_CITY, :VENDOR_STATE as VENDOR_STATE, :VENDOR_ZIPCODE as VENDOR_ZIPCODE, :VENDOR_SPONSORID as VENDOR_SPONSORID,
	 :CREATED_BY as CREATED_BY,:VENDOR_UUID as VENDOR_UUID, :LAST_UPDATED_BY as LAST_UPDATED_BY, :IS_VENDOR_DISABLED as IS_VENDOR_DISABLED,:IS_VPAUTO_ENABLED AS IS_VPAUTO_ENABLED, :IS_GROUP_VISIBILITY as IS_GROUP_VISIBILITY, :IS_PRICING_MATRIX as IS_PRICING_MATRIX, :SMALLCELL_PRICING_MATRIX as SMALLCELL_PRICING_MATRIX, :VENDOR_MDGID as VENDOR_MDGID, SYSTIMESTAMP as CREATED_DATE, SYSTIMESTAMP as LAST_UPDATED_DATE
	  FROM dual x) src ON (tgt.VENDOR_ID = src.VENDOR_ID) 
	WHEN MATCHED THEN 
	  UPDATE set tgt.IS_VENDOR_DISABLED = src.IS_VENDOR_DISABLED, tgt.VENDOR_SERVICE_EMAIL = src.VENDOR_SERVICE_EMAIL, tgt.VENDOR_NAME = src.VENDOR_NAME, tgt.VENDOR_CATEGORY = src.VENDOR_CATEGORY, tgt.VENDOR_PEOPLESOFTID = src.VENDOR_PEOPLESOFTID, tgt.SMALLCELL_PRICING_MATRIX = src.SMALLCELL_PRICING_MATRIX, tgt.IS_PRICING_MATRIX = src.IS_PRICING_MATRIX, tgt.VENDOR_CONTACT_INFO = src.VENDOR_CONTACT_INFO, tgt.VENDOR_ADDRESS = src.VENDOR_ADDRESS, tgt.VENDOR_CITY = src.VENDOR_CITY, tgt.VENDOR_STATE = src.VENDOR_STATE, tgt.VENDOR_ZIPCODE = src.VENDOR_ZIPCODE, tgt.VENDOR_SPONSORID = src.VENDOR_SPONSORID , tgt.VENDOR_MDGID = src.VENDOR_MDGID, tgt.VENDOR_UUID = src.VENDOR_UUID
  WHERE tgt.VENDOR_ID = src.VENDOR_ID
  WHEN NOT MATCHED THEN INSERT (tgt.VENDOR_ID , tgt.VENDOR_NAME, tgt.VENDOR_CATEGORY, tgt.VENDOR_AREA, tgt.VENDOR_REGION, tgt.VENDOR_PEOPLESOFTID, tgt.VENDOR_SERVICE_EMAIL, tgt.VENDOR_CONTACT_INFO, tgt.VENDOR_ADDRESS, tgt.VENDOR_CITY, tgt.VENDOR_STATE, tgt.VENDOR_ZIPCODE, tgt.VENDOR_SPONSORID, tgt.CREATED_BY, tgt.VENDOR_UUID, tgt.LAST_UPDATED_BY, tgt.IS_VENDOR_DISABLED,tgt.IS_VPAUTO_ENABLED, tgt.IS_GROUP_VISIBILITY, tgt.IS_PRICING_MATRIX, tgt.SMALLCELL_PRICING_MATRIX, tgt.VENDOR_MDGID, tgt.CREATED_DATE, tgt.LAST_UPDATED_DATE) 
  VALUES (src.VENDOR_ID, src.VENDOR_NAME, src.VENDOR_CATEGORY, src.VENDOR_AREA, src.VENDOR_REGION, src.VENDOR_PEOPLESOFTID, src.VENDOR_SERVICE_EMAIL, src.VENDOR_CONTACT_INFO, src.VENDOR_ADDRESS, src.VENDOR_CITY, src.VENDOR_STATE, src.VENDOR_ZIPCODE, src.VENDOR_SPONSORID,src.CREATED_BY, src.VENDOR_UUID, src.LAST_UPDATED_BY, src.IS_VENDOR_DISABLED,src.IS_VPAUTO_ENABLED, src.IS_GROUP_VISIBILITY, src.IS_PRICING_MATRIX, src.SMALLCELL_PRICING_MATRIX, src.VENDOR_MDGID, src.CREATED_DATE, src.LAST_UPDATED_DATE)`,

	'getOpstrakerId': `select OPSTRACKER_USERID FROM VENDOR_USER_INFO where ISSO_USERID = :ISSO_USERID`,
	'updateprojectBuildInfo': 'update project_build_details set SERIAL_NUMBER = :SERIAL_NUMBER,LAST_UPDATED_BY=:LAST_UPDATED_BY, LAST_UPDATED_DATE=SYSTIMESTAMP, SOURCE=:SOURCE where SITE_UNID=:SITE_UNID and SECTOR_ID=:SECTOR_ID and PROJECT_NUMBER=:PROJECT_NUMBER',
	'saveprojectBuildInfo': `insert into project_build_details (SITE_UNID,SITE_ID,SITE_NAME,PROJECT_NUMBER,PROJECT_TYPE,PROJECT_STATUS,PS_LOCATION_ID,SECTOR_ID,ENODEB_ID,SERIAL_NUMBER,USER_ID,COMMENTS,VENDOR_ID,VENDOR_NAME,LAST_UPDATED_BY,LAST_UPDATED_DATE, SOURCE) ( `,
	'getToBeLinkedCompanyInfo': `select * from VENDOR_COMPANY_REF where vendor_id in ( `,
	'getUserAndCompanyProfile': `select a.*, b.* from VENDOR_USER_INFO a, VENDOR_COMPANY_REF b where a.EMAIL_ADDRESS=:email and b.vendor_id=a.vendor_id`,
	'getExistingLinkedUsers': `select * from VENDOR_LINKED_USER_INFO where email_address =:email and LINK_STATUS='Y'`,
	'getUserInfoToUnlink': `select a.*, b.FIRST_NAME, b.LAST_NAME from VENDOR_LINKED_USER_INFO a, vendor_user_info b where upper(a.opstracker_userid)=upper(b.opstracker_userid) and a.linked_user_id in ( `,
	'getExisitngLinkedUsersForVendorId': `select a.*, b.FIRST_NAME, b.LAST_NAME, b.PHONE_NUMBER, c.VENDOR_SPONSER_EMAIL from VENDOR_LINKED_USER_INFO a, VENDOR_USER_INFO b, VENDOR_COMPANY_REF c  where (a.VENDOR_ID=b.VENDOR_ID and b.vendor_id=c.vendor_id) and a.CONTACT_UNID=b.CONTACT_UNID and 
a.EMAIL_ADDRESS=b.EMAIL_ADDRESS and (a.LINKED_VENDOR_ID=:vendor_id or a.VENDOR_ID=:vendor_id)  and a.LINK_STATUS='Y'`,
	'linkExistingVendorToNewCompany': `insert into VENDOR_LINKED_USER_INFO 
	(CONTACT_UNID, VENDOR_ID, LINKED_VENDOR_ID, EMAIL_ADDRESS, OPSTRACKER_USERID, IVR_ACTIVE, LINK_STATUS, LINKED_BY, LINKED_ON, LAST_UPDATED_BY, LAST_UPDATED_DATE)
	values (:contact_uuid, :vendor_id, :to_link_vendor_id, :email, :opstracker_userid, :ivr_status, :status, :created_by, systimestamp, :created_by, systimestamp)`,
	'getGroupedVendors': 'select * from VENDOR_COMPANY_REF where vendor_mdgid in ( select vendor_mdgid from vendor_company_ref where vendor_id in (',
	'unLinkVendor': `update VENDOR_LINKED_USER_INFO set LINK_STATUS='N', LAST_UPDATED_DATE=SYSTIMESTAMP, LAST_UPDATED_BY=:0 where LINKED_USER_ID in ( `,
	'deleteUserContact': `DELETE FROM VENDOR_USER_INFO WHERE CONTACT_UNID=:contactUnid`,
	'getPMListsSiteCountGroupedByCompanyCodeandPMlist': `select a.pm_list_id,a.pm_list_status, b.pm_item_status, b.COMPANY_CODE, count(*) from VENDORPM_LIST a, VENDORPM_LIST_ITEM_IOP b where a.pm_list_id=b.PM_LIST_ID and (b.INCLUDED_IN_PMLIST='Y' or b.pm_item_status='MISMATCHED') and a.pm_list_id in 
(select pm_list_id from VENDORPM_LIST vl where vl.PM_LIST_YEAR=:year and vl.PM_TYPE_ID=:pm_type_id and vl.MANAGER_ID=:mgrId and vl.VENDOR_ID=:vendor_id and vl.FREQUENCY=:frequency and 
TO_CHAR(vl.CREATED_DATE, 'MM/DD/YYYY')=TO_CHAR(:createdDate, 'MM/DD/YYYY')) group by a.PM_LIST_ID,a.pm_list_status, b.COMPANY_CODE,b.pm_item_status`,
	'getPSLocationIdsOfMismatchedList': `SELECT distinct  a.*, b.COMPANY_CODE  "COMPANY_CODE_PS", b.CURRENT_POBU FROM VENDORPM_LIST_ITEM_IOP a, VENDORPM_SITE_CMPNY_CODE_REF b WHERE a.PM_ITEM_STATUS='MISMATCHED' and a.PM_LIST_ID IN (:pmListId) and a.PS_LOCATION_ID is not null and a.PS_LOCATION_ID=b.PS_LOCATION_ID`,
	'updateSyncedSitesToMatchingPMlist': `update vendorpm_list_item_iop set PM_ITEM_STATUS='DRAFT', LAST_UPDATED_BY='SYSTEM MISMATCHED_SITES_SYNCUP', LAST_UPDATED_DATE=systimestamp, COMPANY_CODE=:COMPANY_CODE, INCLUDED_IN_PMLIST='Y',PM_LIST_ID=:NEW_PM_LIST_ID where pm_list_id = :PM_LIST_ID and PM_LIST_ITEM_ID in (`,
	'archiveSites': `update vendorpm_list_item_iop set PM_ITEM_STATUS='ARCHIVED',INCLUDED_IN_PMLIST='N', LAST_UPDATED_BY='SYSTEM MISMATCHED_SITES_SYNCUP', LAST_UPDATED_DATE=systimestamp where PM_LIST_ITEM_ID in (`,
	'insertVendorCompany': `insert into VENDOR_COMPANY_REF (VENDOR_ID,VENDOR_NAME,VENDOR_CATEGORY,VENDOR_AREA,VENDOR_REGION,VENDOR_PEOPLESOFTID,VENDOR_SERVICE_EMAIL,VENDOR_CONTACT_INFO,VENDOR_ADDRESS,VENDOR_CITY,VENDOR_STATE,VENDOR_ZIPCODE,VENDOR_UUID,VENDOR_SPONSORID,VENDOR_SPONSER_EMAIL,CREATED_BY,LAST_UPDATED_BY,IS_VENDOR_DISABLED,IS_GROUP_VISIBILITY,IS_PRICING_MATRIX,VENDOR_MDGID,CREATED_DATE,LAST_UPDATED_DATE) values 
(:vendor_id,:vendor_name,:vendor_category,:area,:region,:peoplesoft_id,:service_email,:contact,:address,:city,:state,:zip,:uuid,:vendor_sponsor_id,:spsr_email,:meta_createdby,:meta_lastupdateby,:is_vendor_disabled,:is_group_visibility,:is_pricing_matrix,:mdg_id,systimestamp,systimestamp)`,
	'insertDeviceTestReqData': `insert into DEVICE_TEST_REQUEST (DEVICE_REQUEST_TYPE,DEVICE_TEST_TYPE,DEVICE_BAND_TYPE,DEVICE_BAND_ID,PROJECT_ID,
    DEVICE_TEST_STATUS,DEVICE_TEST_RESULT,VENDOR_USER_ID,VENDOR_USER_NAME,TEST_TRIGGERED_ON,DEVICE_VDU_ACTIVE,SITE_TYPE,SITE_UNID,MARKET,SUBMARKET,VENDOR_ID,VENDOR_COMPANY,CREATED_DATE,CREATED_BY) 
    VALUES(:DEVICE_REQUEST_TYPE,:DEVICE_TEST_TYPE,:DEVICE_BAND_TYPE,:DEVICE_BAND_ID,:PROJECT_ID,
    :DEVICE_TEST_STATUS,:DEVICE_TEST_RESULT,:VENDOR_USER_ID,:VENDOR_USER_NAME,SYSTIMESTAMP,:DEVICE_VDU_ACTIVE,:SITE_TYPE,:SITE_UNID,:MARKET,:SUB_MARKET,:VENDOR_ID,:VENDOR_COMPANY,SYSTIMESTAMP,:CREATED_BY)`,
	'getDeviceTestDetail': 'SELECT  PROJECT_ID,DEVICE_VDU_ACTIVE,DEVICE_TEST_TYPE,DEVICE_BAND_TYPE,DEVICE_REQUEST_ID,DEVICE_TEST_STATUS,DEVICE_TEST_RESULT,VENDOR_ID,VENDOR_COMPANY,SITE_UNID,MARKET,SUBMARKET,CREATED_DATE FROM DEVICE_TEST_REQUEST WHERE PROJECT_ID=:PROJECT_ID and TEST_ACTIVE=:TEST_ACTIVE',
	'updateTestActive': 'UPDATE DEVICE_TEST_REQUEST SET TEST_ACTIVE=:TEST_ACTIVE WHERE PROJECT_ID=:PROJECT_ID AND DEVICE_TEST_TYPE=:TEST_TYPE',
	'updateTestStatus': 'UPDATE DEVICE_TEST_REQUEST SET DEVICE_TEST_STATUS=:DEVICE_TEST_STATUS WHERE PROJECT_ID=:PROJECT_ID AND DEVICE_TEST_TYPE=:TEST_TYPE',
	'insertHealthcheck': `insert into HEALTH_CHECK_REQUEST (HLTH_REQUEST_TYPE,WORK_REQUEST_ID,SITE_UNID,SITE_NAME,WORK_REQUEST_TYPE,
		HLTH_REQUEST_ID,HLTH_REQUEST_STATUS,HLTH_REQUEST_EMAIL,HLTH_COMMAND_LIST,USER_ID,USER_NAME,VENDOR_ID,VENDOR_COMPANY,CREATED_BY,
		CREATED_DATE,CREATED_BY_NAME,LAST_UPDATED_BY,LAST_UPDATED_DATE,HLTH_REQUEST_NODEIDS,TARGETED_OPTION,SECTOR_LOCK_UNLOCK_REQ_ID, COMMENTS)VALUES
		(:HLTH_REQUEST_TYPE,:WORK_REQUEST_ID,:SITE_UNID,:SITE_NAME,:WORK_REQUEST_TYPE,
		:HLTH_REQUEST_ID,:HLTH_REQUEST_STATUS,:HLTH_REQUEST_EMAIL,:HLTH_COMMAND_LIST,:USER_ID,:USER_NAME,:VENDOR_ID,:VENDOR_COMPANY,:CREATED_BY,
		SYSTIMESTAMP,:CREATED_BY_NAME,:LAST_UPDATED_BY,SYSTIMESTAMP,:HLTH_REQUEST_NODEIDS,:TARGETED_OPTION,:SECTOR_LOCK_UNLOCK_REQ_ID,:COMMENTS)`,
	'insertSectorComment': `insert into SECTOR_LOCK_COMMENTS (LOCK_REQ_ID,WORK_ID,WORK_NOTES,REQ_SOURCE,SITE_UNID,CREATED_BY)
	values(:LOCK_REQ_ID,:WORK_ID,:WORK_NOTES,:REQ_SOURCE,:SITE_UNID,:CREATED_BY) RETURNING SEC_CMMT_UNQ_ID INTO :cmt_request_id`,
	'updateSlrLastWorked' : `UPDATE sector_lock_unlock_request SET LAST_WORKED_BY=:lastWork WHERE lock_unlock_request_id=:id`,
	'getSlrNote' : `select * from sector_lock_unlock_request a, sector_lock_comments b
	where a.LOCK_UNLOCK_REQUEST_ID = b.lock_req_id and a.LOCK_UNLOCK_REQUEST_ID=:id and a.request_status NOT IN('CANCELLED','COMPLETED')
	and b.NOTIFY_STATUS IS NULL`,
	'updateSlrNoteStatus' : `update sector_lock_comments set notify_status=:status where SEC_CMMT_UNQ_ID =:id and notify_status is null`,
	'getHealthCheckDetaails': `SELECT HLTH_REQUEST_ID,SECTOR_LOCK_UNLOCK_REQ_ID,POST_HC_RESULT FROM HEALTH_CHECK_REQUEST WHERE SITE_UNID=:SITE_UNID`,
	'updatehltchkstatus': `UPDATE HEALTH_CHECK_REQUEST SET HLTH_REQUEST_STATUS=:HLTH_REQUEST_STATUS WHERE HLTH_REQUEST_ID=:HLTH_REQUEST_ID`,
	'getStartDate': `SELECT ATTRIBUTE_VALUE FROM CONFIG_REF_TBL WHERE ATTRIBUTE_NAME=:ATTRIBUTE_NAME`,
	'getPmListForManager': `select * from PM_MANAGER_NOTIFY where MANAGER_ID IN (UPPER(:mgrid), lower(:mgrid))`,
	'getPmListForFE': `select * from PM_FE_NOTIFY where BUYER_ID IN (UPPER(:feid), lower(:feid))`,
	'getPmListForDraftReview': `select * from PM_DRAFT_REVW_VIEW where LOWER(MANAGER_ID)=:mgrId`,
	'upsertSerialDetails': `MERGE INTO ATOL_INFO_5G info USING (
		SELECT  :SI_ATOLL_INFO_5GR_ID as SI_ATOLL_INFO_5GR_ID,:PROJECT_NUMBER as PROJECT_NUMBER,:UNITSERIALNUMBER as UNITSERIALNUMBER,:SERVINGDONORSERIALNO as SERVINGDONORSERIALNO,:DONORGNODEBID as DONORGNODEBID,
			:UNITTYPE as UNITTYPE,:DONORBANDINFO as DONORBANDINFO,:DONORBANDCLASS as DONORBANDCLASS,:DONORGNBDUID as DONORGNBDUID,
			:DONORGNBDUNUMBER as DONORGNBDUNUMBER,:REPEATERMANUFACTURER as REPEATERMANUFACTURER,:REPEATERMODEL as REPEATERMODEL
		FROM dual x
	) temp ON ( info.SI_ATOLL_INFO_5GR_ID = temp.SI_ATOLL_INFO_5GR_ID and info.PROJECT_NUMBER = temp.PROJECT_NUMBER )
WHEN MATCHED THEN
	UPDATE SET info.UNITSERIALNUMBER = temp.UNITSERIALNUMBER, info.SERVINGDONORSERIALNO = temp.SERVINGDONORSERIALNO
	WHERE info.SI_ATOLL_INFO_5GR_ID = temp.SI_ATOLL_INFO_5GR_ID and info.PROJECT_NUMBER = temp.PROJECT_NUMBER
WHEN NOT MATCHED THEN
	INSERT (info.SI_ATOLL_INFO_5GR_ID,info.PROJECT_NUMBER,info.UNITSERIALNUMBER,info.SERVINGDONORSERIALNO,info.DONORGNODEBID,info.UNITTYPE,info.DONORBANDINFO,
info.DONORBANDCLASS,info.DONORGNBDUID,info.DONORGNBDUNUMBER,info.REPEATERMANUFACTURER,info.REPEATERMODEL)
		VALUES ( temp.SI_ATOLL_INFO_5GR_ID,temp.PROJECT_NUMBER,temp.UNITSERIALNUMBER,temp.SERVINGDONORSERIALNO,temp.DONORGNODEBID,temp.UNITTYPE,temp.DONORBANDINFO,
temp.DONORBANDCLASS,temp.DONORGNBDUID,temp.DONORGNBDUNUMBER,temp.REPEATERMANUFACTURER,temp.REPEATERMODEL )`,
	'upsertProjectDetails': `MERGE INTO project_details pd USING ( 
		SELECT  :siteid as siteid, :site_unid as site_unid, :sitename as sitename, :proj_number as proj_number, 
			:project_name as project_name, :project_type as project_type, :project_status as project_status, :ps_loc_code as ps_loc_code,
			:field_engineer_id as field_engineer_id, :field_engineer as field_engineer, :manager_id as manager_id,
			:manager as manager, :project_initiative as project_initiative, :market as market, :submarket as submarket
		FROM dual x 
	) temp ON ( pd.PROJECT_NUMBER = temp.proj_number ) 
WHEN MATCHED THEN   
	UPDATE SET pd.PROJECT_NAME = temp.project_name, pd.PROJECT_TYPE = temp.project_type, pd.PROJECT_STATUS = temp.project_status, pd.PROJECT_INITIATIVE = temp.project_initiative, pd.SITE_ID = temp.siteid, pd.SITE_UNID = temp.site_unid, pd.SITE_NAME = temp.sitename, 
	pd.PS_LOC_CODE = temp.ps_loc_code, pd.FE_ID = temp.field_engineer_id, pd.FIELD_ENGINEER = temp.field_engineer, pd.MANAGER_ID = temp.manager_id, pd.MANAGER = temp.manager, pd.MARKET = temp.market, pd.SUBMARKET = temp.submarket
	WHERE pd.PROJECT_NUMBER = :proj_number
WHEN NOT MATCHED THEN 
	INSERT ( pd.PROJECT_NUMBER, pd.PROJECT_NAME, pd.PROJECT_TYPE, pd.PROJECT_STATUS, pd.PROJECT_INITIATIVE, pd.SITE_ID,
			pd.SITE_UNID, pd.SITE_NAME, pd.PS_LOC_CODE, pd.FE_ID, pd.FIELD_ENGINEER, pd.MANAGER_ID, pd.MANAGER, pd.MARKET, pd.SUBMARKET ) 
		VALUES (  temp.proj_number, temp.project_name, temp.project_type, temp.project_status, temp.project_initiative, temp.siteid, 
			temp.site_unid, temp.sitename, temp.ps_loc_code, temp.field_engineer_id, temp.field_engineer, temp.manager_id, temp.manager, temp.market, temp.submarket )`,
	'getProjectDetails': `select SITE_ID as "siteid", SITE_UNID as "site_unid", SITE_NAME as "sitename", PROJECT_NUMBER as "proj_number", 
	PROJECT_NAME as "project_name", PROJECT_TYPE as "project_type", PROJECT_STATUS as "project_status", PS_LOC_CODE as "ps_loc_code",
			FIELD_ENGINEER as "field_engineer", FE_ID as "engineer_id",
			MANAGER as "manager", PROJECT_INITIATIVE as "project_initiative" from PROJECT_DETAILS where MARKET=:market and SUBMARKET=:submarket`,

	'getDiscrepancyDetailsGntr': `SELECT
		    vli.pm_list_id,
		    vli.pm_list_item_id,
		    vli.pm_tmplt_attr_name attribute_name,
		    vli.pm_tmplt_attr_old_value old_value,
		    vli.pm_tmplt_attr_new_value new_value
		FROM
		    vendorpm_list_item_ps     vr,
		    vendorpm_list_item_result vli
		WHERE
		        vr.pm_list_id = vli.pm_list_id
		    AND vr.pm_list_item_id = vli.pm_list_item_id
		    AND vli.pm_template_id = 1
		    AND vli.pm_tmplt_attr_id IN ( 4, 5, 6, 7, 10, 11, 12 )
		    AND vr.pm_item_status NOT IN ( 'PENDING', 'PENDING_DRAFT' )
		    AND lower(vli.pm_tmplt_attr_old_value) != lower(vli.pm_tmplt_attr_new_value)
		    AND vli.pm_list_item_id =: pm_list_item_id`,
			'upsertvduDetails': `MERGE INTO PROJECT_VDU_REPLACE pd USING ( 
				SELECT  :requestId as requestId, :executed_on as executed_on, :projectId as projectId, :job_desc as job_desc, :exec_id as exec_id, :status as status, 
					:description as description, :action_name as action_name, :vdu_id as vdu_id, :siteunid as siteunid, :siteName as siteName, :vendorId as vendorId, :vendorName as vendorName FROM dual x 
			) temp ON ( pd.EXEC_ID = temp.exec_id and pd.REQUEST_ID = temp.requestId) 
		WHEN MATCHED THEN   
			UPDATE SET pd.DESCRIPTION = temp.description, pd.EXECUTED_ON = TO_TIMESTAMP(temp.executed_on, 'YYYY-MM-DD HH24:MI:SS'), pd.ACTION_NAME = temp.action_name, pd.STATUS = temp.status
			WHERE pd.EXEC_ID = :exec_id and pd.REQUEST_ID = temp.requestId
		WHEN NOT MATCHED THEN 
			INSERT ( pd.EXEC_ID, pd.REQUEST_ID, pd.ACTION_NAME, pd.STATUS, pd.VDU_ID, pd.JOB_DESC, pd.DESCRIPTION, pd.PROJECT_ID, pd.EXECUTED_ON, pd.LAST_UPDATED_DATE, pd.SITE_UNID, pd.SITE_NAME, pd.VENDOR_ID, pd.VENDOR_NAME) 
				VALUES (  temp.exec_id, temp.requestId, temp.action_name, temp.status, temp.vdu_id, temp.job_desc, temp.description, temp.projectId, TO_TIMESTAMP(temp.executed_on, 'YYYY-MM-DD HH24:MI:SS'), systimestamp, temp.siteunid, temp.siteName, temp.vendorId, temp.vendorName)`,
	'getPollingDataVDU': `SELECT * from PROJECT_VDU_REPLACE where PROJECT_ID= :projectId`,
	'getTodayVduData':`SELECT distinct(request_id) as REQUEST_ID, PROJECT_ID, VDU_ID , SITE_UNID, SITE_NAME, VENDOR_ID, VENDOR_NAME from PROJECT_VDU_REPLACE where TRUNC(LAST_UPDATED_DATE)=TRUNC(SYSDATE) and LOWER(STATUS) NOT IN 'completed'`,
	'getDiscrepancyDetailshvac': `SELECT
		    vrs.pm_list_id,
		    vrs.pm_list_item_id,
		    vid.attribute_name   attribute_name,
		    vid.attribute_value  new_value,
		    vid.attribute_fields old_value
		FROM
		    vendor_inspection_rslt_smry vrs,
		    vendor_inspection_details   vid
		WHERE
		        vrs.inspection_unid = vid.inspection_unid
		    AND vid.attribute_id IN ( 54, 55, 56, 57, 58 )
		    AND lower(vid.attribute_value) != lower(vid.attribute_fields)
		    AND vrs.insp_status = 'COMPLETED'
		    AND vrs.pm_list_item_id=: pm_list_item_id`,
	'updateAckDiscrepancy': `UPDATE VENDORPM_LIST_ITEM_PS SET IS_ACKNOWLEDGED='Y',IS_ACKNOWLEDGED_BY=:IS_ACKNOWLEDGED_BY,IS_ACKNOWLEDGED_DATE=SYSTIMESTAMP WHERE PM_LIST_ID=:PM_LIST_ID AND PM_LIST_ITEM_ID=: PM_LIST_ITEM_ID`,
	'getEquipmentInfo': `select d.EQUIPMENT_UUID,d.EQUIPMENT_ATTRIBUTE_NAME,d.EQUIPMENT_ATTRIBUTE_VALUE from SITE_INFO_TBL a LEFT OUTER JOIN ( select b.EQUIPMENT_TYPE,b.SITE_UUID,c.* from SITE_EQUIPMENT_DETAIL_TBL b, 
			SITE_EQUIPMENT_INFO_TBL c where b.EQUIPMENT_TYPE=:pmType and b.EQUIPMENT_UUID = c.EQUIPMENT_UUID) d on d.SITE_UUID=a.SITE_UUID
			WHERE upper(a.site_unid)=:site_unid`,
	'getAddRemoveHvacs': `SELECT vrs.pm_list_id,vrs.pm_list_item_id,vid.attribute_fields
		FROM vendor_inspection_rslt_smry vrs, vendor_inspection_details   vid
		WHERE vrs.inspection_unid = vid.inspection_unid 
		AND (vid.attribute_id=72 AND (vid.attribute_fields LIKE 'ADD%' OR vid.attribute_fields LIKE 'REMOVE%'))
		AND vrs.insp_status = 'COMPLETED' AND vrs.pm_list_item_id =:pm_list_item_id`,
	'getPOToCheck': `select * from vendorpm_list where po_num=:po_num`,
	'resyncHvacSitesData' : `select * from resync_hvac_sites where SYNC_STATUS IS NULL`,
	'updateSyncStatus': `UPDATE resync_hvac_sites SET SYNC_STATUS=:STATUS where MARKET=:MARKET and SUB_MARKET=:SUB_MARKET AND MANAGER_ID=:MANAGER_ID`,
	'getErpfromConfig' : `select * from config_ref_tbl where attribute_name in ('ENABLE_ERP','ERP_BANNER_IOP','ENABLE_ESA')`,
	'updateLockActive' : `update SECTOR_LOCK_ACTION set ISACTIVE='0' where SECTOR_LOCK_UNLOCK_REQ_ID=:SECTOR_LOCK_UNLOCK_REQ_ID`,
	'updateReplaceAntenna' : `update sector_lock_unlock_request set REPLACE_ANTENNA_WORK=:REPLACE_ANTENNA_WORK where LOCK_UNLOCK_REQUEST_ID=:lockReqId`,
	'saveLockUnlock': `insert into SECTOR_LOCK_ACTION ( SECTOR_LOCK_UNLOCK_REQ_ID, LOCK_UNLOCK_ACTION_REQ_ID, ISACTIVE, ENODEB_ID, RADIO_UNIT, LINKED_VENDOR_ID, EMAIL_ADDRESS, VENDOR, SECTOR, ACTION, ACTION_STATUS, TIMEZONE, REASON, SOURCE, CELL_LIST, RADIO_UNIT_LOCK_STATUS, CREATED_BY, LAST_UPDATED_BY, LAST_UPDATED_DATE, ACTION_OPTIONS) values ( :SECTOR_LOCK_UNLOCK_REQ_ID, :LOCK_UNLOCK_ACTION_REQ_ID, :ISACTIVE, :ENODEB_ID, :RADIO_UNIT, :LINKED_VENDOR_ID, :EMAIL_ADDRESS, :VENDOR, :SECTOR, :ACTION, :ACTION_STATUS, :TIMEZONE, :REASON, :SOURCE, :CELL_LIST, :RADIO_UNIT_LOCK_STATUS, :CREATED_BY, :LAST_UPDATED_BY, systimestamp, :ACTION_OPTIONS)`,
	'updateLockStatus': `update sector_lock_unlock_request set REQUEST_STATUS=:status,IS_AUTO =:isAuto, IS_REMINDER_ACKNOWLEDGED=:isReminderAck, IS_WORK_COMPLETE=:isWorkComplete, WORK_COMPLETE_NOTES=:workCompleteNotes, last_updated_by=:lastUpdatedBy, FAULT_CODE=:faultCode, RESOLUTION_CODE=:resolutionCode, last_update_date=systimestamp where LOCK_UNLOCK_REQUEST_ID=:lockReqId`,
	'updateReminderAck': `update sector_lock_unlock_request set IS_REMINDER_ACKNOWLEDGED=:isReminderAck where LOCK_UNLOCK_REQUEST_ID=:lockReqId`,
	'getPostCheckCount' : `SELECT sector_lock_unlock_req_id,COUNT(sector_lock_unlock_req_id) COUNT FROM health_check_request WHERE sector_lock_unlock_req_id =:id AND hlth_request_type = 'Post-Check' AND lower(post_hc_result) LIKE '%failed%' AND trunc(created_date)>=trunc(sysdate) GROUP BY hlth_request_status,sector_lock_unlock_req_id`,
	'getLockUnlockData' : `select * from sector_lock_action where sector_lock_unlock_req_id =:id and isactive='1'`,
	'getReplaceAntenna' : `select REPLACE_ANTENNA_WORK from sector_lock_unlock_request where LOCK_UNLOCK_REQUEST_ID =:id`,
'updateHealthCheckStatus':`update health_check_request set HLTH_REQUEST_TYPE=:req_type, HLTH_REQUEST_STATUS=:status,LAST_UPDATED_DATE=SYSTIMESTAMP where hlth_request_id=:request_id`,
'getSiteUnidForHealthcheck': `select site_unid from health_check_request where trunc(created_date)=trunc(sysdate) and post_hc_result is null and sector_lock_unlock_req_id is not null`,
'updatePcHcResult': `update health_check_request set post_hc_result =:pHcResult,LAST_UPDATED_DATE=SYSTIMESTAMP where hlth_request_id= :request_id`,
'getGcUserIdForHC': `select user_id,sector_lock_unlock_req_id,WORK_REQUEST_ID,post_hc_result from health_check_request where sector_lock_unlock_req_id is not null and hlth_request_id= :request_id`,
'getSiteUnidForLockUnlock': `SELECT slu.site_unid FROM sector_lock_action sla, sector_lock_unlock_request slu WHERE  sla.sector_lock_unlock_req_id=slu.lock_unlock_request_id and trunc(slu.created_date)=trunc(sysdate) AND sla.isactive = 1 AND upper(sla.action_status) in ('NEW','IN PROGRESS')`,
'updateSlrStatus': `UPDATE sector_lock_action SET ACTION_STATUS =:status,LAST_UPDATED_DATE=SYSTIMESTAMP WHERE LOCK_UNLOCK_ACTION_REQ_ID=:action_id and upper(ACTION)=upper(:ACTION)`,
'updateReasonForSlr': `UPDATE sector_lock_action SET REASON = :reason,LAST_UPDATED_DATE=SYSTIMESTAMP where lock_unlock_action_req_id =:action_id and isactive='1'`,
'getGcUserId': `select a.gc_user_id,a.work_order_id,a.request_status,b.lock_unlock_action_req_id,b.action,b.action_status from sector_lock_unlock_request a,sector_lock_action b
where a.lock_unlock_request_id=b.sector_lock_unlock_req_id and a.lock_unlock_request_id = :osw_request_id and UPPER(b.action_status) in ('NEW','IN PROGRESS')`,
'gets4NotifypoView': `select * from s4_notifypo_view`,
		'updateActiveFlag':`update sector_lock_action set isactive='0',LAST_UPDATED_DATE=SYSTIMESTAMP where sector_lock_unlock_req_id =:id`,
		'userIssoId' : `select isso_userid from vendor_user_info where contact_unid=:contactUnid and isso_userid is not null`,
		'getAllPmListDetails':`select a.PM_LIST_name, C.PM_TYPE_name, a.manager, a.buyer,TO_CHAR(a.created_date, 'MM/DD/YYYY') created_date,a.ESA_ORDER_NUM, a.vendor_name, b.PM_LOCATION_NAME,b.PS_LOCATION_ID,b.mdg_id MDGLC, b.PM_ITEM_STATUS,a.po_num, b.LINE_NUMBER LINE, d.INVOICINGOOS
from vendorpm_list a JOIN vendorpm_type_ref c ON  a.pm_type_id = c.PM_TYPE_ID
LEFT OUTER JOIN vendorpm_list_item_iop b ON a.pm_list_id=b.pm_list_id 
LEFT OUTER JOIN VENDORPM_LIST_ITEM_PS d ON 
	(b.pm_List_id=d.pm_List_id and b.PM_LOCATION_UNID=d.PM_ITEM_UNID )
where a.manager_id=:mdgId
and a.pm_list_year=:year  and b.INCLUDED_IN_PMLIST='Y'
and ((a.PM_LIST_STATUS IN ('DRAFT','IN PROGRESS') and a.ESA_ORDER_NUM is null) or (a.po_status != 'Cancelled' and a.po_num is not null))
order by a.po_num, a.buyer, b.LINE_NUMBER`,
'getPmListIdsInMar':`Select DISTINCT(PM_LIST_ID) from VENDORPM_LIST_ITEM_IOP WHERE pm_item_due_date >= TO_DATE('01/03/2023','DD/MM/YYYY')`,
'getOpenOswCount':`select * from sector_lock_unlock_request where gc_user_id=:user_id and request_status not in ('COMPLETED','HAND_OFF','CANCELLED') ORDER BY CREATED_DATE DESC`,
'getOswDates':`select created_date AS OSW_date from sector_lock_unlock_request where work_order_id=:work_order_id and request_status='COMPLETED' order by created_date desc fetch first 5 rows only`,
'lockReqIds' : `select LOCK_UNLOCK_ACTION_REQ_ID,ACTION from sector_lock_action where sector_lock_unlock_req_id=:oswRequestId`,
'oswReqIdsToUpdate' : `select lock_unlock_request_id from sector_lock_unlock_request where upper(request_status) in ('NEW','IN_PROGRESS'`,
'syncOswStatus':`update sector_lock_unlock_request set request_status=:status,last_update_date=systimestamp where lock_unlock_request_id=:id`,
'getCompanyInfoForVendor':`select * from vendor_company_ref where vendor_mdgid=:vendor_mdgid`,
'getPsLocId': `select vendor_peoplesoftid from vendor_company_ref where vendor_id=:vendorId`,
'saveFavoriteSubMarket': 'update VENDOR_USER_INFO set FAVORITE_SUBMARKET=:FAVORITE_SUBMARKET, LAST_ACCESSED_SUBMARKET=:LAST_ACCESSED_SUBMARKET, LAST_UPDATED_DATE=systimestamp where OPSTRACKER_USERID=:OPSTRACKER_USERID',
'getCompletedSitesInfo':`select * from pm_completed_notify_view`,
'changeAutoVpPermission': `update vendor_company_ref set IS_VPAUTO_ENABLED=:auto_vp_Status,last_updated_by=:lastUpdatedBy,last_updated_date=systimestamp where VDR_CMPNY_UNQ_ID IN(`,
'getCompanyInfoForVendorCompanyDetails':`select * from vendor_company_ref where is_vendor_disabled='N' and vendor_id IN (
select Distinct vendor_id from sector_lock_unlock_request where vendor_id is not null and created_date>= sysdate - Interval '6' month)`,
'getUserInfoCompanyLinked': `select * from vendor_user_info where vendor_id in ( `,
'getCountVpAutomationAudit':`Select COUNT(1) as COUNT from VENDOR_COMPANY_AUDIT_TBL where field_name='OSW Automation' and old_value='Y' and new_value='N' and company_uuid IN (Select cmpny_uuid from vendor_company_ref where vendor_id=:vendor_id)`,
'getGenFuelData': `SELECT equip_unq_id, site_unid, site_name, site_status, switch, gen_status, gen_remaining_hours, market, sub_market, mdg_id, latitude_decimal, longitude_decimal, zip, address, emis_has_generator, fuze_gas_diesel_restr, diesel_restricted, gen_portable_compatible, gen_portable_plug, gen_portable_plug_type, gen_portable_plug_desc, LISTAGG(attribute_name || '^' || attribute_value, ';') WITHIN GROUP(ORDER BY gen_site_unid) gen_attributes
		FROM (SELECT a.equip_unq_id equip_unq_id, a.site_unid site_unid, a.site_name site_name, a.site_status site_status, a.switch switch, a.gen_status gen_status, a.gen_remaining_hours gen_remaining_hours, a.market market,a.sub_market sub_market, a.mdg_id mdg_id, a.latitude_decimal latitude_decimal, a.longitude_decimal longitude_decimal, a.zip zip, a.address address, a.emis_has_generator emis_has_generator, a.fuze_gas_diesel_restr fuze_gas_diesel_restr, a.diesel_restricted diesel_restricted, a.gen_portable_compatible gen_portable_compatible, a.gen_portable_plug gen_portable_plug, a.gen_portable_plug_type gen_portable_plug_type, to_char(dbms_lob.substr(a.direction, 4000)) site_directions, a.gen_portable_plug_desc gen_portable_plug_desc, b.attribute_value attribute_value, b.attribute_name attribute_name, b.site_unid gen_site_unid
  		FROM equip_site_info_dtl a, equip_info_dtl b
  		WHERE a.site_unid = b.site_unid AND lower(a.market) = lower(:market) AND lower(a.sub_market) in(`,
'syncFuelLevelData':
		  `DECLARE
			  SITE_DATA FUEL_INFO_TYPE;
			  EQUIPMENT_ATTR_DATA FUEL_EQPT_INFO_TYPE;
  
			  SITE_DATA_ARRAY FUEL_INFO_TYP_ARR;
			  EQUIPMENT_ATTR_DATA_ARRAY FUEL_EQUIPMENT_INFO_TYP_ARR;
  
			  SITE_DATA_COUNT integer := 0;
			  EQUIPMENT_ATTR_DATA_COUNT integer := 0;
			  
		  BEGIN
  
			  SITE_DATA_COUNT := :SITE_DATA_ITEMCOUNT;
			  EQUIPMENT_ATTR_DATA_COUNT := :EQUIPMENT_ATTR_DATA_ITEMCOUNT;
  
			  SITE_DATA_ARRAY := FUEL_INFO_TYP_ARR();
			  EQUIPMENT_ATTR_DATA_ARRAY:= FUEL_EQUIPMENT_INFO_TYP_ARR();
  
			  for idx in 1 .. SITE_DATA_COUNT
			  loop
				  SITE_DATA_ARRAY.extend;
  
				  SITE_DATA := FUEL_INFO_TYPE(null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null);
				  
				  SITE_DATA.SITE_UNID := :SITE_UNID(idx);
				  SITE_DATA.SITE_ID := :SITE_ID(idx);
				  SITE_DATA.SITE_NAME := :SITE_NAME(idx);
				  SITE_DATA.MDG_ID := :MDG_ID(idx);
				  SITE_DATA.GEN_STATUS := :GEN_STATUS(idx);
				  SITE_DATA.GEN_REMAINING_HOURS := :GEN_REMAINING_HOURS(idx);
				  SITE_DATA.DIRECTION := :DIRECTION(idx);
				  SITE_DATA.SITE_STATUS := :SITE_STATUS(idx);
				  SITE_DATA.LATITUDE_DECIMAL := :LATITUDE_DECIMAL(idx);
				  SITE_DATA.LONGITUDE_DECIMAL := :LONGITUDE_DECIMAL(idx);
				  SITE_DATA.ZIP := :ZIP(idx);
				  SITE_DATA.ADDRESS := :ADDRESS(idx);
				  SITE_DATA.EMIS_HAS_GENERATOR := :EMIS_HAS_GENERATOR(idx);
				  SITE_DATA.FUZE_GAS_DIESEL_RESTR := :FUZE_GAS_DIESEL_RESTR(idx);
				  SITE_DATA.DIESEL_RESTRICTED := :DIESEL_RESTRICTED(idx);
				  SITE_DATA.SWITCH := :SWITCH(idx);
				  SITE_DATA.GEN_PORTABLE_PLUG_TYPE := :GEN_PORTABLE_PLUG_TYPE(idx);
				  SITE_DATA.GEN_PORTABLE_PLUG := :GEN_PORTABLE_PLUG(idx);
				  SITE_DATA.GEN_PORTABLE_PLUG_DESC := :GEN_PORTABLE_PLUG_DESC(idx);
				  SITE_DATA.GEN_PORTABLE_COMPATIBLE := :GEN_PORTABLE_COMPATIBLE(idx);
				  SITE_DATA.USER_ID := :USER_ID(idx);
				  SITE_DATA.VENDOR_ID := :VENDOR_ID(idx);
				  SITE_DATA.MARKET := :MARKET(idx);
				  SITE_DATA.SUB_MARKET := :SUB_MARKET(idx);
				  
				  
				  SITE_DATA_ARRAY(idx) := SITE_DATA;
			  end loop;
  
			  for idx in 1 .. EQUIPMENT_ATTR_DATA_COUNT
			  loop
				  EQUIPMENT_ATTR_DATA_ARRAY.extend;
  
				  EQUIPMENT_ATTR_DATA := FUEL_EQPT_INFO_TYPE(null,null,null,null,null);
  
				  EQUIPMENT_ATTR_DATA.SITE_UNID := :SITE_UNID_FUEL(idx);
				  EQUIPMENT_ATTR_DATA.GEN_META_UNID := :GEN_META_UNID(idx);
				  EQUIPMENT_ATTR_DATA.ATTRIBUTE_NAME := :ATTRIBUTE_NAME(idx);
				  EQUIPMENT_ATTR_DATA.ATTRIBUTE_VALUE := :ATTRIBUTE_VALUE(idx);
				  EQUIPMENT_ATTR_DATA.SUB_MARKET := :SUBMARKET_FUEL(idx);
  
				  EQUIPMENT_ATTR_DATA_ARRAY(idx) := EQUIPMENT_ATTR_DATA;
			  end loop;
			  
			  FUEL_INFO_DTL_CREATOR(SITE_DATA_ARRAY, EQUIPMENT_ATTR_DATA_ARRAY, RESULT_MSG=>:RESULT_MSG);
			END;`,
	'updateToInprogress':`update VENDORPM_LIST set pm_list_status='IN PROGRESS',last_updated_date=SYSTIMESTAMP,last_updated_by='S4_SYSTEM_UPDATE' where pm_list_id IN (`,
	'getErrorPOsResubmit':`select * from esa_poresubmit_view where submarket=:submarket`,
	'getOSWVendorCount' : `select vendor_id,market,sub_market,count(*) from sector_lock_unlock_request where vendor_id is not null and created_date>= sysdate - Interval '6' month group by market,sub_market,vendor_id`,
	'getSyncScheduleMgr' : 	`select * from esa_process_sync where trunc(created_on)=trunc(sysdate) and process_completed='N' and year=:year and lower(market)=:market`,
	'updateVendorTrained': 'update VENDOR_USER_INFO set IS_VENDOR_TRAINED=:vendor_trained, LAST_UPDATED_DATE=systimestamp where OPSTRACKER_USERID=:opstracker_userid',
	'getPMCommentsFromSummary' : `select * from vendor_inspection_rslt_smry where pm_list_item_id=:id`,
	'getGCInfo':`select * from vendor_user_info where opstracker_userid=:userid`,
	'getVendorUserInfo': `select * from VENDOR_LINKED_USER_INFO where opstracker_userid=:userId order by last_updated_date desc`,
	'updateLockUnlockStatus': `UPDATE sector_lock_action SET ACTION_STATUS =:status,LAST_UPDATED_DATE=SYSTIMESTAMP,LAST_UPDATED_BY=:updated_by WHERE LOCK_UNLOCK_ACTION_REQ_ID=:request_id and upper(ACTION)=upper(:action)`,
	'getPmListId' : 'select * from vendorpm_list where po_num=:po_num',
	'updateInvoiceOOS' : `update vendorpm_list_item_ps set invoicingOOS='Y' where pm_list_id=:PM_LIST_ID and LINE =:LINE AND PM_ITEM_STATUS IN ('PENDING','COMPLETED')`,
	'vendorOSWActions': `SELECT 
		slur.MARKET AS Area,
		slur.SUB_MARKET AS Market,
		slur.SITE_NAME AS Site_Name,
		slur.LOCK_UNLOCK_REQUEST_ID AS lock_unlock_request_id,
		slur.CREATED_DATE AS lock_unlock_request_created_date,
		slur.WORK_ORDER_ID AS work_ID,
		slur.WORK_REQUEST_TYPE AS Work_Request_Type,
		slur.NODE_VENDOR AS Site_vendor,
		slur.VENDOR_NAME AS Vendor_Name,
		slur.VENDOR_COMPANY AS Vendor_company_Name,
		slur.VENDOR_ID AS Vendor_ID,
		slur.VENDOR_MDG_ID AS Vendor_MDGID,
		slur.REQUEST_STATUS AS OSW_Status,
		slur.NON_SERVICE_IMPACTING AS No_Service_Impact,
		sla.ACTION_NAME AS Action_Name,
		sla.ACTION_OPTION AS Action_Option,
		COUNT(sla.ACTION_OPTION) AS Count
	FROM 
		sector_lock_unlock_request slur
	JOIN 
		action_log_tbl sla ON slur.LOCK_UNLOCK_REQUEST_ID = sla.OSW_ID
	WHERE 
		slur.SUB_MARKET = :submarket
		AND slur.CREATED_DATE BETWEEN TO_TIMESTAMP(:start_date, 'DD-MON-YY HH24:MI:SS') AND TO_TIMESTAMP(:end_date, 'DD-MON-YY HH24:MI:SS')
	GROUP BY 
		slur.LOCK_UNLOCK_REQUEST_ID,
		slur.MARKET,
		slur.SUB_MARKET,
		slur.SITE_NAME,
		slur.CREATED_DATE,
		slur.WORK_ORDER_ID,
		slur.WORK_REQUEST_TYPE,
		slur.NODE_VENDOR,
		slur.VENDOR_NAME,
		slur.VENDOR_COMPANY,
		slur.VENDOR_ID,
		slur.VENDOR_MDG_ID,
		slur.REQUEST_STATUS,
		slur.NON_SERVICE_IMPACTING,
		sla.ACTION_NAME,
		sla.ACTION_OPTION
	ORDER BY 
		slur.CREATED_DATE DESC`,
	'getOSWInfo' : `select created_date as "createdDate", LAST_UPDATE_DATE as "lastUpdatedDate" , request_status as "OSWStatus", LOCK_UNLOCK_REQUEST_ID as "OSWID" from sector_lock_unlock_request where work_order_id=:work_order_id`,
	'unLinkUser': `update VENDOR_LINKED_USER_INFO set LINK_STATUS='N', LAST_UPDATED_DATE=SYSTIMESTAMP, LAST_UPDATED_BY=:lastUpdatedBy where OPSTRACKER_USERID = :opstrackerUserId`

};              

var k;
QueryFactory = function () { }

QueryFactory.prototype.fetchQuery = function (queryId) {
	this.k = queryId;
	return ProcedureQueryMap[queryId];
}

module.exports = new QueryFactory();
