# Copyright (c) 2025, Velmurugan and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import get_datetime, now_datetime


class Events(Document):
	def on_submit(self):
		start = get_datetime(self.start_date)
		end = get_datetime(self.end_date)
		if start == end:
			frappe.throw("Start Date Time & End Date Time cannot be same")
		if start < now_datetime():
			frappe.throw("Cannot Create Past Events")

		if end < start:
			frappe.throw("End date is lesser than Start")

	def validate(self):
		existing = frappe.db.exists(
			"Events",
			{
				"name": ["!=", self.name],
				"event_title": self.event_title,
				"start_date": self.start_date,
				"end_date": self.end_date,
			},
		)

		if existing:
			frappe.throw("Same Event Title and Time range already exists")


@frappe.whitelist()
def update_event_after_submit(name, event_title, start_date, end_date, description):
	event = frappe.get_doc("Events", name)

	existing = frappe.db.exists(
		"Events",
		{"name": ["!=", name], "event_title": event_title, "start_date": start_date, "end_date": end_date},
	)

	if existing:
		frappe.throw("Event with same title and time range already exists")

	event.event_title = event_title
	event.start_date = start_date
	event.end_date = end_date
	event.description = description
	event.flags.ignore_validate_update_after_submit = True

	event.save()
	frappe.db.commit()


@frappe.whitelist()
def delete_event(name):
	event = frappe.get_doc("Events", name)
	event.flags.ignore_validate_update_after_submit = True

	if event.docstatus == 1:
		if event.resource_allocated:
			frappe.throw("Cannot delete the event while resources are allocated")
		else:
			event.cancel()
		frappe.db.commit()
