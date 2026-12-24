# Duties

Written from the English texts of Act No. 9 of 2022 and amending Act No. 22 of 2025. Not yet reviewed by a lawyer.

Section numbers refer to the Act as amended. Provisions changed by the amendment are marked "amended". Do not test against the 2022 wording of those provisions.

## Contents

- [How to use this file](#how-to-use-this-file)
- [Scope and role](#scope-and-role)
- [Definitions](#definitions)
- [Part I: processing](#part-i-processing)
- [Part II: rights of data subjects](#part-ii-rights-of-data-subjects)
- [Part III: controllers and processors](#part-iii-controllers-and-processors)
- [Part IV: solicited messages](#part-iv-solicited-messages)
- [Enforcement](#enforcement)
- [Questions for a lawyer](#questions-for-a-lawyer)

## How to use this file

- Each duty has a stable ID. Give each ID one product-level result and a breakdown by app.
- Take the legal status of each Part from [legal-status.md](legal-status.md).
- "Requires" states the law. "Check" suggests evidence and is not law. Never cite a "Check" item as a legal requirement.
- "Ask" lists facts code cannot show. An answer is evidence that something was said. Note where it is not backed by a document.
- Use Not applicable only when the facts that rule a duty out are established.

| Role | Duties |
| --- | --- |
| Controller | All, except D22 |
| Processor | D20, D22, D26 |

## Scope and role

### Does the Act apply? (s.2)

It applies to processing of personal data if either is true:

- the processing takes place wholly or partly in Sri Lanka; or
- the controller or processor is domiciled or ordinarily resident in Sri Lanka, is incorporated or established under Sri Lankan law, offers goods or services to data subjects in Sri Lanka, or specifically monitors their behaviour in Sri Lanka.

It does not apply to data processed by an individual purely for personal, domestic or household purposes, or to data that is not personal data.

Section 3 gives the Act precedence over inconsistent written law on personal data protection. A public authority governed by another written law may follow that law so far as it is consistent with the Act.

### Which role? (s.56)

Decide the role for each processing activity.

- A controller determines the purposes and means, alone or jointly.
- A processor processes on behalf of a controller. It must be a separate entity. Employees and internal departments are not processors.
- Joint controllers determine purposes and means together and are jointly responsible (s.21(2)).
- A processor that acts outside written instructions, or determines purposes and means itself, is deemed a controller for that processing (s.22(2)).

## Definitions

- Personal data: information that can identify a person directly or indirectly, including names, identification numbers, financial data, location data and online identifiers. Device and advertising identifiers can qualify.
- Data subject: an identified or identifiable natural person, alive or deceased.
- Child: a person under 16.
- Special categories: data revealing racial or ethnic origin, political opinions, or religious or philosophical beliefs; genetic data; biometric data used to identify a person uniquely; health data; data on sex life or sexual orientation; data on offences, criminal proceedings and convictions; and any personal data relating to a child.
- Financial data is personal data but is not a special category.
- Photographs that may indicate race or ethnicity count as data revealing racial or ethnic origin.
- Consent: a freely given, specific, informed and unambiguous indication, by written declaration or affirmative action. Silence and pre-ticked boxes do not fit this definition.
- Pseudonymised data can still identify a person with additional information. Anonymisation is permanent removal of identifiers.
- Written: includes electronic documents.
- Prescribed: set by regulations.

## Part I: processing

### D5.1 Lawful basis

- Law: s.5(a), Schedule I
- Requires: at least one of these conditions for the processing:
  - (a) consent
  - (b) necessary for a contract with the data subject, or steps at their request before one
  - (c) necessary for a legal obligation under written law
  - (d) necessary to respond to an emergency threatening life, health or safety
  - (e) necessary for a public interest task or powers under written law
  - (f) necessary for legitimate interests, unless overridden by the data subject's interests, in particular where the data subject is a child
- Public interest in (e) includes health purposes such as public health, social protection and managing health care services; control of communicable diseases and other serious health threats; and official authorities achieving purposes laid down by law (item (g))
- Legitimate interest in (f) includes cases where the data subject is a client or in the service of the controller; whether the person reasonably expects the processing at the time of collection; processing strictly necessary to prevent fraud; and processing strictly necessary and proportionate for network and information security (item (h)). The balance against the person's interests still applies
- Check: a documented basis for every activity in the data map, including analytics, crash reporting and advertising SDKs. Compare the basis in the privacy notice with what the code does.
- Ask: which condition is relied on for each purpose? For (f), what interest is relied on and how was it weighed?

### D5.2 Special categories

- Law: s.5(b), Schedule II
- Applies when: any special category is processed, including any data relating to a child
- Requires: a Schedule II condition:
  - (a) consent to one or more specified purposes, unless other written law prohibits the processing. For a child, this is the consent of the parent or legal guardian
  - (b) employment, social security or public health obligations provided for in written law
  - (c) an emergency where the data subject cannot consent
  - (d) data manifestly made public by the data subject
  - (e) legal claims
  - (f) a purpose in written law or public interest, with safeguards
  - (g) preventive or occupational medicine, diagnosis, care or health service management, by a licensed or authorised health professional
  - (h) archiving, research or statistics in accordance with law, with safeguards
- Check: schema fields, forms, free-text fields and uploads. Look for date of birth or age, age checks, and a guardian consent flow. An app that may have users under 16 and does not ask age leaves this duty open.
- Ask: can people under 16 use the product, or does it hold data about them?
- Unclear: whether a Schedule I condition is also needed. The Authority's FAQ says both. Section 5 joins its paragraphs with "or". Record both conditions. If only Schedule II is satisfied, add this to the questions for a lawyer.

### D5.3 Consent conditions

- Law: s.5(c), Schedule III, s.56 "consent"
- Applies when: consent is relied on under Schedule I or II, or for messages under s.27
- Requires:
  - (a) the controller can demonstrate consent
  - (b) where consent is part of a written declaration that also covers other matters, the request is clearly distinguishable, intelligible, easily accessible, and in clear and plain language
  - (c) in judging whether consent is freely given, special consideration goes to whether a contract or service is conditional on consent to data it does not need. This is a factor in the assessment, not an outright ban
  - (d) the data subject is told before consenting that consent can be withdrawn at any time
- Check: stored consent records with user, purpose, wording version and time. Default state of toggles. Whether SDKs start before consent. Whether consent is separate from accepting terms. Whether withdrawal is mentioned at the point of consent.
- Ask: can the owner produce the record for a given user?

### D5.4 Criminal investigation data

- Law: s.5(d), Schedule IV
- Applies when: data is processed for investigations of offences or related security measures
- Requires: processing only in accordance with applicable written law, with appropriate safeguards
- Ask: does the product support investigations by law enforcement or a similar body? If not, Not applicable.

### D6 Purpose

- Law: s.6
- Requires: specified, explicit and legitimate purposes, and no further processing incompatible with them. Archiving in the public interest, research and statistics are not incompatible, subject to s.10.
- Check: each field and event has a stated purpose. Look for reuse, such as support data used for marketing or production data used for testing or model training.

### D7 Minimisation

- Law: s.7
- Requires: data that is adequate, relevant and proportionate, to the extent necessary for the purpose
- Check: fields collected and never read, broad device permissions, precise location where approximate would do, full records returned by APIs, personal data in analytics events and logs.

### D8 Accuracy

- Law: s.8
- Requires: data that is accurate and up to date, with every reasonable step taken to erase or rectify inaccurate or outdated data without undue delay
- Check: users can view and edit their data, input validation, and corrections that reach copies in other apps and services.

### D9 Retention

- Law: s.9
- Requires: data kept in identifiable form only as long as necessary for the purpose. Longer storage is allowed for archiving in the public interest, research and statistics, subject to s.10.
- Check: retention periods, scheduled deletion, soft-delete flags never purged, logs, backups, file storage, inactive accounts, and data left with third parties.
- Ask: what period applies to each category, and what enforces it?

### D10 Security

- Law: s.10
- Requires: integrity and confidentiality through appropriate technical and organisational measures, including encryption, pseudonymisation, anonymisation or access controls, or other prescribed measures, to prevent unauthorised or unlawful processing and loss, destruction or damage
- Check: encryption in transit and at rest, authorisation on every data endpoint, row-level rules, storage bucket access, secrets in code, token storage on devices, personal data in logs, backups, staff access.
- Note: the listed measures are examples joined by "or". Missing one is not automatically a gap. Judge whether the measures as a whole are appropriate to the data. The Authority's FAQ describes this as risk-based.

### D11.1 Privacy notice

- Law: s.11(a), Schedule V items 1 to 3
- Requires: at the time of collection, in writing or electronically, in a concise, transparent, intelligible and easily accessible form:
  - (a) identity and contact details of the controller and any representative
  - (b) contact details of the Data Protection Officer, where applicable
  - (c) purposes and legal basis
  - (d) the legitimate interest, where Schedule I(f) is relied on
  - (e) categories of personal data collected
  - (f) where consent is relied on, the right to withdraw and how to do so
  - (g) recipients or third parties, if applicable
  - (h) cross-border transfers intended, if applicable
  - (i) retention period, or the criteria for setting it
  - (j) the rights in Part II and how to exercise them
  - (k) the right to complain to the Authority
  - (l) whether providing the data is a statutory or contractual requirement or needed to enter a contract, whether the person is obliged to provide it, and the consequences of not doing so
  - (m) automated decision-making under s.18, including profiling, with meaningful information about the logic, significance and consequences
- Also requires: before further processing for a new purpose, detailed information on that processing and purpose (item 2)
- Exception: information the data subject already has (item 3), and the cases in item 6
- Check: record a result for each of the 13 items. Compare recipients, categories and countries with the data map. Check the notice is shown at collection in every app, including sign-up, web forms and guest use.
- Note: a notice that omits a recipient found in code is at most Partly met.

### D11.2 Notice for data obtained indirectly

- Law: s.11(a), Schedule V items 4 to 6
- Applies when: data comes from anywhere other than direct interaction with the data subject, such as contact uploads, social sign-in, data brokers or other users
- Requires: the item 1 information plus the source and whether it was publicly accessible. Provide it within a reasonable period and within one month of obtaining the data; at the latest at first communication, if used to contact the person; or at first disclosure, if disclosure to another recipient is envisaged.
- Exceptions (item 6): the person already has the information; providing it is impossible or a disproportionate effort, or would seriously impair the objectives of the processing, in which case protective measures are needed; written law expressly requires the obtaining or disclosure and provides safeguards; or professional privilege or legal secrecy applies.

### D11.3 Telling people about decisions on requests

- Law: s.11(b)
- Requires: information about any decision on a Part II request, in the same clear form as the notice
- Check: assess with D17. Section 11 starts before Part II, so report the status of both.

### D12 Data Protection Management Programme

- Law: s.12, amended. Section 12(2) was repealed and guidelines now come under s.51A
- Requires: internal controls and procedures that:
  - (a) maintain duly catalogued records showing how sections 5 to 11 are implemented
  - (b) are designed around the structure, scale, volume and sensitivity of processing
  - (c) provide safeguards based on section 24 impact assessments
  - (d) are integrated into the governance structure
  - (e) establish internal oversight
  - (f) have a mechanism to receive complaints, conduct inquiries and identify personal data breaches
  - (g) are updated through periodic monitoring and assessment
  - (h) facilitate the rights in sections 13, 14, 15, 16 and 18
- Check: record a result for each of the 8 items. In code, look for audit logs, alerting and a complaints contact.
- Ask: is there a written programme, who owns it, and when was it last reviewed?

## Part II: rights of data subjects

No commencement date has been appointed. Test for readiness.

There is no right to data portability in the Act.

Requests are made in writing, which includes electronically. In-app controls can help but do not replace a route for written requests.

### D13 Access

- Law: s.13
- Requires: on written request, confirmation of whether data has been processed, access to it, and the Schedule V information
- Check: an export or lookup that covers every store and third party in the data map.

### D14.1 Withdrawal of consent

- Law: s.14(1)
- Requires: withdrawal at any time by written request, where processing rests on consent. Earlier processing stays lawful.
- Check: withdrawal stops the processing in every app, service and SDK, including queued jobs.

### D14.2 Objection

- Law: s.14(2)
- Requires: handling of requests to refrain from further processing based on Schedule I(e) or (f), or Schedule II(f). The right does not cover other bases.

### D15 Rectification and completion

- Law: s.15
- Requires: correction or completion without undue delay, subject to s.17. No duty to collect data the purpose does not need. Where data must be kept as evidence under written law or a court order, refrain from further processing it without rectifying.
- Check: corrections reach copies held in other apps and by processors.

### D16 Erasure

- Law: s.16
- Requires: handling of written requests for erasure where:
  - (a) processing contravenes sections 5 to 11
  - (b) consent on which processing is based is withdrawn
  - (c) erasure is required by written law or a court order
- Check: trace account deletion through every database, bucket, cache, search index, analytics tool and connected app. A record deleted in one app and kept in another is a gap.
- Note: the right is limited to these grounds. It is not a general right to deletion on demand.

### D17 Handling requests

- Law: s.17, amended
- Requires:
  - reply in writing without undue delay and within one month of receipt, saying whether the request is granted or refused, with reasons unless written law prohibits giving them (17(1))
  - extension, where needed for assigned reasons, of up to two further months and no more than three months from receipt (17(1A)), with the data subject told before the first month ends (17(1B))
  - information on the right of appeal to the Authority when refusing (17(1C))
  - refusal only on the grounds in 17(2)
  - a record of reasons for refusal, given to the Authority on written request (17(3))
  - no charge, unless rules of the Authority allow a fee (17(6))
- Refusal grounds, 17(2): national security; public order; an inquiry, investigation or procedure under written law; prevention, detection, investigation or prosecution of offences; rights and freedoms of others under written law; technical and operational feasibility; inability to establish identity; a requirement under written law to process the data. The feasibility and identity grounds are subject to 17(4), which lets the controller ask for more information to confirm identity.
- Who may ask, 17(5): the data subject; a parent, person with parental authority or guardian of a minor; a court-appointed guardian or administrator of a person who is physically or mentally unfit; a person authorised in writing; an heir, within ten years of death. The manner is to be prescribed.
- Check: a request channel, receipt dates, deadline tracking, identity checks that do not collect excessive data, and response templates.
- Note: the 2022 text gave 21 working days and allowed prescribed fees. Both were repealed.

### D18 Automated decisions

- Law: s.18, amended
- Applies when: a decision is based solely on automated processing, with no manual processing, and has created or is likely to create an irreversible and continuous impact on rights and freedoms under the Constitution or any written law
- Requires: review of the decision on request
- Exceptions, 18(2): authorised by written law; authorised in a manner determined by the Authority; based on consent; or necessary for a contract with the data subject. The contract exception does not cover special categories. The controller must follow any safeguards set by rules.
- Check: scoring, automatic rejection, suspension, pricing, matching and moderation, including decisions by AI services.
- Note: the Act does not define "irreversible and continuous impact". If decisions are made with no manual processing but it is unclear whether the impact meets that test, use Can't verify and add a question for a lawyer. Do the same for item (m) of D11.1.

### D19 Appeals

- Law: s.19, amended
- Requires: where the Authority allows an appeal, the controller gives effect to the decision within the period set, and tells the data subject and the Authority what it did (19(4)). A further appeal to the Court of Appeal must be made within thirty days (19(5)).
- Ask: has any appeal been decided? If not, Not applicable.

## Part III: controllers and processors

### D20 Data Protection Officer

- Law: s.20, amended
- Applies to: controllers and processors
- Requires designation where:
  - (1)(a) processing is by a Ministry or government department, except the judiciary acting judicially. The amendment removed public corporations
  - (1)(b)(i) core activities require regular and systematic monitoring of data subjects, on a prescribed scale and magnitude
  - (1)(b)(ii) core activities consist of processing special categories, on a prescribed scale and magnitude
  - (1)(b)(iii) core activities consist of processing that results in a risk of harm to data subjects' rights, in categories set by the Authority's guidelines
- Also requires: contact details published and given to the Authority (20(4)); responsibilities covering advice, compliance, staff capacity, impact assessments and co-operation (20(5)); qualifications as may be prescribed (20(2))
- Notes: the officer may be a third party who is not an employee (s.56, amended). A group of entities may share one who is easily accessible to each. No scale has been prescribed and no guidelines were found on 2026-12-23. If (i), (ii) or (iii) may apply, use Can't verify and add a question for a lawyer.

### D21.1 Choosing and contracting processors

- Law: s.21(1)
- Requires:
  - use only processors that ensure appropriate technical and organisational measures to give effect to the Act and protect data subjects' rights
  - bind each by a contract, or provisions of written law, setting out the subject matter, duration, nature and purpose of processing, type of personal data, categories of data subjects, and obligations of the controller
- Check: list every vendor in the data map that processes personal data. Compare with the contracts provided.
- Ask: for each vendor, is there a signed or accepted data processing agreement?

### D21.2 Joint controllers

- Law: s.21(2)
- Applies when: two or more controllers jointly determine purposes and means
- Requires: joint responsibility for the obligations under the Act
- Ask: does any partner help decide why and how the data is used?

### D22 Processor duties

- Law: s.22
- Applies to: processors and sub-processors
- Requires:
  - (1)(a) process only on the controller's written instructions
  - (1)(b) bind personnel by contract to confidentiality and secrecy, by implementing appropriate measures. Personnel includes consultants, agents and affiliates
  - (1)(c) facilitate compliance audits and inspections on written request
  - (1)(d) on written instruction, erase or return all personal data after services end
  - (3) apply the same duties to sub-processors
- Note: the processor is liable to the controller for its sub-processor's failures (22(4)).
- Check: for multi-tenant products, tenant isolation, per-tenant export and deletion, and use of tenant data for the vendor's own purposes, which can make it a controller.

### D23 Breach notification

- Law: s.23
- Requires: the controller to notify the Authority of a personal data breach in the form, manner and period set by rules. Rules also decide when the Authority and affected data subjects must be told.
- Note: no rules were found on 2026-12-23, only a 2024 draft. The Act itself sets no number of hours. Test whether breaches can be detected, assessed and reported, and state that the timing is not yet set.
- Check: logging, alerting, an incident plan, an owner, and a way to identify and contact affected users. A breach includes accidental loss, not only disclosure.

### D24 Impact assessment

- Law: s.24, amended
- Applies when: the controller intends processing that involves:
  - (1)(a) systematic and extensive evaluation of personal data or special categories, including profiling
  - (1)(b) systematic monitoring of publicly accessible areas or telecommunication networks
  - (1)(c) an activity determined by rules. None were found on 2026-12-23
- Requires: an assessment before processing starts, covering the impact on Part I obligations and Part II rights and the measures to mitigate harm; the Data Protection Officer's assistance; a fresh assessment on any change in methodology, technology or process; submission to the Authority on its written request
- Note: the amendment removed the duty to submit every assessment. The form is to be prescribed and exists only in draft.
- Note: the Act does not define "systematic and extensive". If it is unclear whether an activity meets the test, use Can't verify and add a question for a lawyer.
- Check: recommendation, scoring, behavioural analytics, location tracking, cameras.

### D25 Mitigating risk

- Law: s.25, amended
- Requires:
  - (1) where the assessment indicates a likely risk of harm to rights under the Act, measures to mitigate it before processing
  - (7) consultation with the Authority where s.24(1) processing is carried out in relation to national security, public order and public health
- Note: the general option to consult the Authority about unmitigated risk was repealed.

### D26 Overseas transfers

- Law: s.26, replaced by the amendment, and Directives No. 1 of 2026
- Applies to: controllers and processors
- Requires: see [transfers.md](transfers.md)

## Part IV: solicited messages

No commencement date has been appointed. Test for readiness.

### D27 Marketing messages

- Law: s.27
- Applies when: messages by post, telecommunication, electronic or similar means are intended to promote goods, services, a person or an organisation, including those of third parties
- Requires:
  - (1), (2) consent that meets Schedule III (D5.3)
  - (3) details of how to opt out free of charge, both when contact information is collected and with every message
  - (4) the nature of the message and the identity of the controller or third party
  - (5) any code or prefix set by rules. None were found on 2026-12-23
- Excludes: internet-based advertisements a data subject has consented to in order to obtain a free service from the controller (27(6))
- Check: push, SMS, email and in-app campaigns; consent separate from service messages; opt-out honoured in every tool that sends.

## Enforcement

Report these as context, not as duties with results.

- Section 35, in operation: after an inquiry and an opportunity to be heard, the Authority may issue a binding written directive to stop conduct, take corrective steps, or pay compensation to a person who suffered harm, loss or damage. Ask whether the owner has received one.
- Section 38, no date appointed: failing to comply with a s.35 directive can bring a penalty of up to Rs. 10 million for each non-compliance. A repeat brings an additional penalty of twice the amount imposed. The penalty follows non-compliance with a directive, not the underlying duty directly.
- Section 38(6), no date appointed: directors and responsible officers of a company, partners of a firm, or responsible officers of another body are liable for the penalty unless they prove they had no knowledge of the failure, or exercised all due care and diligence.
- Section 38(5), no date appointed: other regulators may still act, including by suspending a business or cancelling a licence.
- Section 39, no date appointed: factors in setting a penalty include the effectiveness of the management programme (D12), mitigation, co-operation and data categories.
- Section 40, no date appointed: an exemption, restriction or derogation is allowed only where a law provides for it, it respects the essence of fundamental rights and freedoms, and it is necessary and proportionate for a purpose the section lists. If the owner claims an exemption, ask which law provides it and add a question for a lawyer.
- Section 34, in operation: the Authority may license controllers or processors that provide identity management and related services. If the product does this, add a question for a lawyer.

## Questions for a lawyer

Add those that are relevant to the product, plus any found during the audit. Transfer questions are in [transfers.md](transfers.md).

- Do special categories need a Schedule II condition alone, as "or" in s.5 suggests, or a Schedule I condition as well, as the Authority's FAQ says?
- From 1 January 2027, must a notice describe Part II rights and how to exercise them (Schedule V(j)), and must a programme facilitate them (s.12(1)(h)), while Part II is not in force?
- Must withdrawal of consent be honoured from 1 January 2027? Schedule III(d) requires people to be told they can withdraw, but the right is in s.14.
- How do Part I and Part III apply to data collected before 1 January 2027? The Act contains no transition clause for existing data.
- Section 17(5) refers to a "minor", which the Act does not define, while "child" means under 16. Who may exercise rights for a person aged 16 or 17?
- What form and period apply to breach notification under s.23 if it starts before any rules are made?
- Can the thresholds in s.20(1)(b) apply before a scale is prescribed or guidelines are issued?
- Can the Authority issue a s.35 directive for conduct before the provision contravened came into operation?
- Do the Sinhala texts differ from the English on any point relied on? Only the English texts were reviewed.
