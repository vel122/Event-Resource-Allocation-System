frappe.ui.form.on("Event Resource Allocation", {
	refresh(frm) {
		frm.fields_dict["resources"].grid.wrapper.on(
			"click",
			"input[data-fieldname='resource_id']",
			function () {
				let $row = $(this).closest(".grid-row");
				let grid_row = $row.data("grid-row");
				if (!grid_row) return;

				let r = grid_row.doc;

				frm.set_query("resource_id", "resources", function (doc, cdt, cdn) {
					let row = locals[cdt][cdn];

					if (!row.resource_type) {
						return { filters: { name: "_____NO_MATCH____" } };
					}

					return {
						filters: {
							resource_type: row.resource_type,
						},
					};
				});
			}
		);

		frm.set_query("event_id", () => ({
			filters: { docstatus: 1 },
		}));

		if (frm.doc.docstatus === 1) {
			frm.add_custom_button("Update Resources", () => {
				let dialog = new frappe.ui.Dialog({
					title: "Update Resources",
					fields: [
						{
							fieldname: "resources",
							fieldtype: "Table",
							label: "Resources",
							in_place_edit: true,
							fields: [
								{
									fieldname: "resource_type",
									label: "Resource Type",
									fieldtype: "Select",
									options: frappe.meta.get_docfield("Resource", "resource_type")
										.options,
									in_list_view: 1,
									reqd: 1,
								},
								{
									fieldname: "resource_id",
									label: "Resource ID",
									fieldtype: "Link",
									options: "Event Resource",
									in_list_view: 1,
									reqd: 1,
								},
								{
									fieldname: "resource_name",
									label: "Resource Name",
									fieldtype: "Data",
									in_list_view: 1,
								},
							],
						},
					],
					primary_action_label: "Update",
					primary_action(values) {
						frappe.call({
							method: "event_resource_allocation.event_resource_allocation.doctype.event_resource_allocation.event_resource_allocation.update_resources_from_dialog",
							args: {
								docname: frm.doc.name,
								resources: values.resources,
							},
							callback(r) {
								if (!r.exc) {
									frm.reload_doc();
									dialog.hide();
								}
							},
						});
					},
				});
				const dialog_grid = dialog.fields_dict.resources.grid;

				dialog_grid.get_field("resource_id").get_query = function (doc, cdt, cdn) {
					let row = dialog_grid.get_row(cdn).doc || {};
					return {
						filters: {
							resource_type: row.resource_type || "",
						},
					};
				};

				dialog_grid.wrapper.on(
					"change",
					"input[data-fieldname='resource_id']",
					function () {
						let $row = $(this).closest(".grid-row");
						let grid_row = $row.data("grid-row");

						if (!grid_row) return;

						let resource_id = grid_row.doc.resource_id;

						if (resource_id) {
							frappe.db.get_doc("Event Resource", resource_id).then((doc) => {
								grid_row.doc.resource_name = doc.resource_name;
								grid_row.refresh();
							});
						}
					}
				);

				dialog.$wrapper.on("shown.bs.modal", () => {
					let table = dialog.fields_dict.resources.grid;

					table.df.data = frm.doc.resources.map((r) => ({
						doctype: "Resource",
						resource_type: r.resource_type,
						resource_id: r.resource_id,
						resource_name: r.resource_name,
					}));

					table.refresh();
				});
				dialog_grid.wrapper.on("click", ".grid-add-row", function () {
					setTimeout(() => {
						let rows = dialog_grid.get_data();
						let last = rows[rows.length - 1];
						if (last && !last.doctype) {
							last.doctype = "Resource";
						}
						dialog_grid.refresh();
					}, 50);
				});

				dialog.show();
			});

			frm.add_custom_button("Go to Event", () => {
				frappe.set_route("Form", "Events", frm.doc.event_id);
			});

			frm.add_custom_button("Delete Allocation", () => {
				frappe.call({
					method: "event_resource_allocation.event_resource_allocation.doctype.event_resource_allocation.event_resource_allocation.delete_allocation",
					args: {
						name: frm.doc.name,
						event_id: frm.doc.event_id,
					},
					callback: (r) => {
						if (!r.exc) frm.reload_doc();
					},
				});
			});
		}
	},
});
frappe.ui.form.on("Resource", {
	resource_type(frm, cdt, cdn) {
		let row = locals[cdt][cdn];

		frm.set_query("resource_id", "resources", function (doc, cdt2, cdn2) {
			let r = locals[cdt2][cdn2];

			if (!r.resource_type) {
				return { filters: { name: "_____NO_MATCH____" } };
			}

			return {
				filters: {
					resource_type: r.resource_type,
				},
			};
		});
		row.resource_id = "";
		row.resource_name = "";
		frm.refresh_field("resources");
	},

	resource_id(frm, cdt, cdn) {
		let row = locals[cdt][cdn];

		let duplicates = frm.doc.resources.filter(
			(r) => r.resource_type === row.resource_type && r.resource_id === row.resource_id
		);

		if (duplicates.length > 1) {
			frappe.msgprint({
				title: "Duplicate Entry",
				indicator: "red",
				message: `Resource <b>${row.resource_id}</b> is already allocated for type <b>${row.resource_type}</b>.`,
			});

			row.resource_id = "";
			row.resource_name = "";
			frm.refresh_field("resources");
			return;
		}
		if (row.resource_id) {
			frappe.db.get_doc("Event Resource", row.resource_id).then((doc) => {
				row.resource_name = doc.resource_name;
				frm.refresh_field("resources");
			});
		}
	},
});
