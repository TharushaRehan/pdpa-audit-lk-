# Overseas transfers

Covers section 26, replaced in full by s.10 of Act No. 22 of 2025, and the Personal Data Protection (Instruments for Cross-Border Data Flows) Directives No. 1 of 2026, dated 18 December 2026 ("the Directive"). Both were read in the original English.

Status: section 26 starts 1 January 2027. Work out the label from [legal-status.md](legal-status.md).

Do not apply the 2022 text of section 26. Adequacy decisions and the general rule that public authorities process only in Sri Lanka were repealed.

## What counts

A cross-border data flow is the movement of personal data out of Sri Lanka for processing in a third country (s.56). A third country is any territory or country other than Sri Lanka. Processing includes storage and making available, so hosting, backups, logs, analytics, crash reports, email, push messages and support tools can all count.

## The rule

A controller or processor may transfer only if it:

1. ensures compliance with Part I, Part II and sections 20 to 25, as the case may be (s.26(1)); and
2. adopts an instrument specified by directive that makes the recipient's commitments binding and enforceable (s.26(2)).

Section 26(3) lists exceptions that apply notwithstanding s.26(1). Nothing in the Act allows transfers by default. The Act and the Directive contain no prior approval step.

## Procedure

For each service, SDK, host and overseas team in the data map:

1. Record the recipient, its role (controller, processor or sub-processor), the data sent and the purpose.
2. Record the country, with evidence such as a region setting, contract or vendor document. A vendor's head office is not evidence of where data is processed. If the country is unknown, the result is Can't verify.
3. If the data leaves Sri Lanka, look for an instrument from the table below. One is enough (directive 2).
4. If there is none, test the exceptions.
5. If the owner is a public authority, apply the public authority check as well.
6. Check the continuing duties.

## Instruments

| Instrument | Directive | Conditions |
| --- | --- | --- |
| Binding corporate rules | 3(a)(i), 4 | Both sender and recipient are subject to them. Only for a group of firms under common control |
| Agreement | 3(a)(ii), 4 | Both sender and recipient have entered into it |
| Code of conduct | 3(b)(i), 4 | The recipient has undertaken to comply, and an expert body monitors compliance on a mandatory basis |
| Binding certification scheme | 3(b)(ii), 4 | The recipient is certified under a qualifying scheme |
| Cross-border processing impact assessment | 3(c), 5 | The sender has carried it out, and it reaches the conclusion required below |

The first four must also meet all of these (directive 4(1)):

- If the recipient is a controller, written, binding and enforceable controller's processing obligations apply to it.
- If the recipient is a processor or sub-processor, written, binding and enforceable processor's processing obligations apply to it.
- Enforceable rights are expressly conferred on data subjects in respect of those obligations.

Controller's processing obligations are those in Part I, Part II and sections 20 to 25, plus a written, binding and enforceable agreement with any processor. Processor's processing obligations are designating a Data Protection Officer where s.20(1) requires one, complying with s.22, and entering into such an agreement (directive 8).

A vendor's standard data processing agreement is not enough by its existence alone. Check it for each point above, in particular the enforceable rights of data subjects.

### Certification systems in the Schedule

1. Global Cross-Border Privacy Rules (CBPR) System.
2. Europrivacy, of the European Centre for Certification and Privacy.
3. A certification scheme of an EU member state, Switzerland or the United Kingdom, by which a duly accredited body certifies compliance with the GDPR or the national general data protection law.
4. Any other scheme by which a duly accredited body certifies compliance with a data protection law, standard or code containing obligations substantially similar to Part I, Part II and sections 20 to 25.

A security certificate such as ISO/IEC 27001 or SOC 2 is not named. Whether one could fall within item 4 is a question for a lawyer. Do not count it as an instrument.

### Impact assessment

This is separate from the impact assessment in section 24. The sender must have assessed (directive 5):

- the third country's written law and enforcement mechanisms on personal data; and
- the recipient's binding and enforceable commitments.

It must reasonably conclude that the combination ensures appropriate safeguards for the rights and remedies under the Act. An assessment without that conclusion does not qualify.

## Exceptions, s.26(3)

| Paragraph | Ground | Evidence |
| --- | --- | --- |
| (a) | Explicit consent to the proposed transfer, after being told its possible risks | Consent wording and stored record. General acceptance of terms or a privacy policy is not enough |
| (b) | Necessary to perform a contract with the data subject, or pre-contract steps at their request | Why the service cannot be provided without the transfer |
| (c) | Necessary to establish, exercise or defend legal claims relating to the data subject | The claim |
| (d) | Necessary for public interest as defined in Schedule I item (g) | The public interest relied on |
| (e) | Necessary to respond to an emergency threatening the data subject's life, health or safety, or where the legal guardian is physically or legally incapable of consenting | The emergency |
| (f) | Only a transit of personal data through Sri Lanka | The data flow |
| (g) | Other prescribed conditions | None found on 2026-12-23 |

Convenience or cost does not show that a transfer is necessary.

## Public authorities, s.26(4) and (5)

A public authority must not transfer categories of data prescribed by the Minister. No such regulation was found on 2026-12-23. As amended, "public authority" excludes public corporations and companies incorporated under the Companies Act. The Directive does not override this prohibition (directive 10(b)).

## Continuing duties under the Directive

| Directive | Duty | Applies when |
| --- | --- | --- |
| 6 | Process in line with the controller's or processor's processing obligations | The organisation itself processes data directly in a third country |
| 7(a) | The board or equivalent authority ensures all necessary steps are taken to comply with those obligations and the Act | Data goes for further processing to a recipient to whom the Act may not apply under s.2(1) |
| 7(b) | An annual report on those steps goes to the board or equivalent authority | Same |
| 9 | Give the Authority a copy of the instrument relied on, and of any directive 7 annual report, if requested in writing | Any cross-border data flow. See the questions below |

## Choosing a result

| Result | When |
| --- | --- |
| Met | The country is known, a qualifying instrument or exception is evidenced for every overseas recipient, and the continuing duties are met |
| Partly met | Some recipients are covered, or an instrument exists but lacks a required condition |
| Gap | Data goes overseas and the owner confirms there is no instrument or exception |
| Can't verify | The country is unknown, or the instrument is said to exist but was not provided |
| Not applicable | The complete data map shows no personal data leaving Sri Lanka |

Absence of a document from a repo does not prove it does not exist. Ask first.

## Questions for a lawyer

- How can s.26(1) and the controller's processing obligations in the Directive be met while they include Part II, which has no commencement date?
- Does the Directive bind before s.26 starts, given that it has no commencement clause?
- The Directive applies generally but cites s.33(c), which concerns directives to "any specific controller or processor". Does this affect its force?
- Section 38 penalties attach to directives issued under s.35. What is the direct consequence of not following this Directive?
- In directive 9, do the words "if requested by such Authority in writing" apply to the instrument as well as the annual report, or must the instrument be filed without a request?
- Section 26(3) disapplies s.26(1). Does a transfer under an exception still need an instrument under s.26(2)?
- Do transfers that began before 1 January 2027 need an instrument from that date? The Act and Directive contain no transition clause.
