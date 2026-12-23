=== DPDP Desk ===
Tags: dpdp, consent, privacy, india, cookie banner
Requires at least: 6.2
Tested up to: 6.9
Requires PHP: 7.4
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Consent banner, privacy notice, consent log and data-request desk for India's DPDP Act.

== Description ==

DPDP Desk gives a small Indian business tools for asking permission, recording choices and answering data requests on its website, with the Digital Personal Data Protection Act in mind.

* Consent banner with one choice per purpose, nothing pre-ticked, and "Reject all" as easy to use as "Accept all"
* A permanent button to change or withdraw consent
* Holds the scripts you list until the visitor agrees
* An itemised notice: which data, why, and what it makes possible
* Space for your own checked text in the 22 scheduled languages
* A consent log with CSV export, stored on your own site without names or IP addresses
* A request form for access, correction, erasure, nomination and complaints, with email confirmation and an answer-by date

This plugin is a tool, not legal advice. It does not create, provide or guarantee legal compliance. Ask a lawyer what the Act requires of your business.

= What it cannot hold =

It holds scripts that WordPress loads by handle. For a script pasted into a theme or header, change its tag to `<script type="text/plain" data-dpdp="analytics">`. It does not hold images, iframes or cookies set by the server.

Built by Amogh Sai Krishnan. [All my cool projects](https://amogh-code.github.io/)

== Installation ==

1. Install and activate the plugin.
2. Create a page containing `[dpdp_notice]` and `[dpdp_request_form]`.
3. Go to DPDP Desk > Settings, describe what you collect, pick the page and switch the banner on.
4. Follow the checklist under DPDP Desk > Overview.

== Frequently Asked Questions ==

= Does this make my site compliant? =

No plugin can do that. It covers the consent, notice and request parts of a website. Security, breach reporting, children's data and contracts with your suppliers are separate work.

= Does it send data to anyone else? =

No. The plugin contacts no outside service. Consent records and requests stay in your own WordPress database, and emails go out through your own site.

= Do you provide translations? =

No. You paste text that a fluent speaker has checked. A language appears to visitors only when all of its fields are filled.

= What happens to my records if I delete the plugin? =

Settings are removed. The consent log and requests are kept, because you may need them as evidence. To delete them too, add `define( 'DPDP_DESK_DELETE_RECORDS', true );` to wp-config.php before you delete the plugin.

== Screenshots ==

1. The consent banner on a site.
2. The privacy notice and request form.
3. Settings, where you describe what you collect and why.
4. The set-up checklist.

== Changelog ==

= 0.1.0 =
* First version.
