# Spec Delta

## Purpose

Defines the fields, input controls, dropdown options, and conditional selections shown when collecting qualified-lead details, both when marking a lead Qualified and when adding a qualified lead.

## ADDED Requirements

### Requirement: Qualified-lead form sections and fields
The system SHALL present the Interest, Customer Detail, Customer, Purchase, i-CROP, Hand over to Team Leader, and Follow-up sections with the fields, controls, and required rules listed below.

#### Scenario: Qualified-lead field reference
- **WHEN** a user opens the qualified-lead collection form
- **THEN** the system shows these sections and fields (Required fields MUST be answered before submission)

| Section | Field | Control | Required | Dropdown / options |
| --- | --- | --- | --- | --- |
| Interest | Interested model | Dropdown | Yes | Active car models from configuration |
| Interest | Suffix | Dropdown | Only when the selected model has variants | Active variants of the selected model |
| Customer Detail | Title | Dropdown | No | Title options |
| Customer Detail | First name | Text | Yes | — |
| Customer Detail | Last name | Text | No | — |
| Customer Detail | Customer category | Dropdown | Yes | `Individual`, `Institutional` |
| Customer Detail | Subcategory | Dropdown | Yes | Dependent on Customer category |
| Customer Detail | Organization name | Text | Only when Customer category is `Institutional` | — |
| Customer Detail | Address line 1, 2, 3 | Text | Line 1 required; 2 and 3 optional | Only when `COLLECT_QUALIFIED_ADDRESS` is enabled |
| Customer Detail | State, District, City / Town, Location | Dependent dropdowns | All required when address collection is enabled | Loaded from geographic data for the selected parent |
| Customer | Customer profile | Pill radio group | Yes | Customer profile options |
| Customer | Customer location | Text (area / town) | Yes | — |
| Customer | Nearest RTO | Text (e.g. `KL-07 Ernakulam`) | Yes | — |
| Purchase | Purchase plan | Pill radio group | Yes | Purchase plan options |
| Purchase | Finance | Pill radio group | Yes | Finance options |
| Purchase | Test drive type | Pill radio group | Yes | Test drive type options |
| i-CROP | Demand Structure | Pill radio group | Yes | `First Time`, `Replacement`, `Additional` |
| i-CROP | Maker | Dropdown | Only when Demand Structure is `Replacement` | i-CROP maker labels |
| i-CROP | Model | Dropdown | Only when Demand Structure is `Replacement` | i-CROP models of the selected maker |
| i-CROP | KM driven | Number | Only when Demand Structure is `Replacement` | Integer 0–2,000,000 |
| i-CROP | Model Year | Dropdown | Only when Demand Structure is `Replacement` | 1998 through the current year |
| i-CROP | Ownership type | Pill radio group | No | `1st Owner`, `2nd Owner`, `3rd Owner`, `4th Owner or more` |
| Hand over to Team Leader | Branch | Dropdown | Yes (omitted for a Sales Officer adding their own lead) | Active branches |
| Hand over to Team Leader | Team Leader | Dropdown | Yes (omitted for a Sales Officer adding their own lead) | Active Team Leaders in the selected branch |
| Follow-up | Lead category | Pill radio group | Yes | `Hot`, `Warm`, `Cold` |
| Follow-up | Next follow-up date | Date | Yes | Today (IST) or later |
| Follow-up | Remarks | Textarea | No | — |

#### Scenario: CAC qualifies a lead
- **WHEN** a CAC opens the Qualified drawer on a lead
- **THEN** the form shows every section listed above, including Hand over to Team Leader

#### Scenario: Sales Officer adds their own lead
- **WHEN** a Sales Officer adds a lead from their dashboard
- **THEN** the form omits the Hand over to Team Leader section and sets the branch, Team Leader, qualification status, and Sales Officer ownership from the signed-in user

### Requirement: Static dropdown and choice options
The system SHALL offer the exact static option sets listed below for the Title, Customer category, Customer profile, Purchase plan, Finance, Test drive type, Demand Structure, Ownership type, and Lead category selections.

#### Scenario: Static option reference
- **WHEN** a user opens a static selection in the qualified-lead form
- **THEN** the system offers these options

| Selection | Options |
| --- | --- |
| Title | `Mr.`, `Mrs.`, `Ms.`, `Miss.`, `Dr.`, `M/S`, `General`, `CAPTAIN`, `COL.`, `BRIG.`, `Lt.Col.`, `MAJ.`, `CDR`, `AIR CDR`, `Air Marshal`, `REV`, `SHREE`, `Swami`, `MAHANT`, `THE`, `WING.CDR` |
| Customer category | `Individual`, `Institutional` |
| Customer profile | `Salaried`, `Business`, `Self Employed`, `Doctor`, `Govt Employee` |
| Purchase plan | `Immediate`, `1-2 Months`, `2-3 Months`, `3+ Months` |
| Finance | `Inhouse`, `Out-House`, `Cash` |
| Test drive type | `Home Test Drive`, `Showroom Visit`, `Not Required` |
| Demand Structure | `First Time`, `Replacement`, `Additional` |
| Ownership type | `1st Owner`, `2nd Owner`, `3rd Owner`, `4th Owner or more` |
| Lead category | `Hot`, `Warm`, `Cold` |

#### Scenario: Customer category is Individual
- **WHEN** a user selects `Individual` as Customer category
- **THEN** the Subcategory dropdown offers `Private Individual`, `Corp Individual`, `Fleet Individual`, `Government Individual`

#### Scenario: Customer category is Institutional
- **WHEN** a user selects `Institutional` as Customer category
- **THEN** the Subcategory dropdown offers `Corporate`, `Fleet`, `Government`, `Other Organization` and the Organization name field appears

### Requirement: Dependent and dynamic selections
The system SHALL derive dependent dropdown options from the parent selection and live configuration, and SHALL disable child dropdowns until their parent is chosen.

#### Scenario: Dependent selection reference
- **WHEN** a user selects a parent value that has dependent options
- **THEN** the system populates the child dropdown as follows

| Dependent selection | Parent | Options |
| --- | --- | --- |
| Suffix | Interested model | Active variants of the chosen model; disabled when the model has no variants |
| Subcategory | Customer category | Individual or Institutional subcategory list |
| Maker | Demand Structure = `Replacement` | i-CROP maker labels from `icrop-options.json` (39 configured makers, e.g. `MARUTI SUZUKI`, `TATA`, `TOYOTA`, `HYUNDAI`, `HONDA`, `MAHINDRA`, `BMW`, `MERCEDES BENZ`) |
| Model | Maker | i-CROP model labels for the chosen maker; duplicate labels display their i-CROP code in parentheses |
| Model Year | — | Each year from 1998 to the current year |
| Team Leader | Branch | Active Team Leaders in the chosen branch, labelled `Name · <count> leads MTD` |
| District | State | Geographic districts for the chosen state (when address collection is enabled) |
| City / Town | District | Geographic cities for the chosen district (when address collection is enabled) |
| Location | City / Town | Geographic locations for the chosen city (when address collection is enabled) |

#### Scenario: Replacement demand structure
- **WHEN** a user selects `Replacement` for Demand Structure
- **THEN** the form reveals Maker, Model, KM driven, Model Year, and Ownership type, and requires Maker, Model, KM driven, and Model Year

#### Scenario: First Time or Additional demand structure
- **WHEN** a user selects `First Time` or `Additional` for Demand Structure
- **THEN** the Maker, Model, KM driven, Model Year, and Ownership type fields are not shown and are not required

#### Scenario: Address collection disabled
- **WHEN** `COLLECT_QUALIFIED_ADDRESS` is false
- **THEN** Address line 1–3, State, District, City / Town, and Location are not shown and are not required

#### Scenario: Duplicate i-CROP model labels
- **WHEN** two models for the selected Maker share the same label
- **THEN** each option includes its i-CROP code in parentheses so the user can distinguish them

### Requirement: Contact and source selections on the Add Lead form
The Add Lead form SHALL collect contact details and a role-specific source selection with the options listed below before the qualified sections.

#### Scenario: Add Lead field and source reference
- **WHEN** a user opens the Add Lead form
- **THEN** the system shows Customer name (required text, 2–80 characters), Mobile number (required, normalized to a valid 10-digit Indian mobile number), Email (optional), and City (optional), plus these role-specific selections

| Role | Source control | Options |
| --- | --- | --- |
| ADMIN, CAC | Lead source (required) | `Tele-in`, `CAC TeleOut` |
| ADMIN, CAC (when `Tele-in`) | Sub-source (required) | `REFERENCE`, `WORD OF MOUTH`, `CAC INITIATIVE`, `CARDEKHO`, `CARWALE`, `DISPLAY EVENT`, `EXISTING CUSTOMER`, `FACEBOOK`, `GOOGLE`, `HOARDINGS`, `INSTAGRAM`, `NEWSPAPER`, `NIPPON WEBSITE`, `NOT DISCLOSED`, `OLX`, `RADIO`, `SELF RESEARCH`, `TEAM BHP`, `TKM WEB`, `TV ADVERTISEMENTS`, `WHATSAPP CHAT`, `YOUTUBE` |
| SALES_OFFICER | Lead source (required) | `Walk-in`, `Sales Cold Call`, `Service Reference` |
| MARKETING_AGENT | Lead source (fixed hidden value), Event name (required text) | `Marketing Agent` |

- **AND** an ADMIN additionally sees an optional Interested model dropdown, an optional Remarks textarea, and an Assign to dropdown with `Round robin (next CAC in turn)`, `Leave unassigned`, and each active CAC; Tele-in Sub-source options are labelled `<sub-source> · <count from the most recent Excel upload>`

#### Scenario: Admin adds a Tele-in lead
- **WHEN** an ADMIN selects `Tele-in` as Lead source
- **THEN** the Sub-source dropdown appears with all 22 Tele-in sub-source options and is required

#### Scenario: Marketing Agent adds a lead
- **WHEN** a MARKETING_AGENT opens the Add Lead form
- **THEN** Lead source is fixed to `Marketing Agent`, the Interested model and Remarks fields are hidden, and Event name is required

### Requirement: Removed i-CROP collection fields
The qualified-lead collection form SHALL NOT collect Activity Memo (`icropMemo`), Follow-up Category (`icropCategory`), Mode/Source (`icropSource`), Sub-source (`icropSubSource`), Contact Method (`icropContact`), Status (`Continue`), or Next Activity (`icropNext`). Validation SHALL NOT require any of those fields, and newly qualified leads SHALL save them as null. Existing stored values MAY remain visible on the lead detail page and in the i-CROP push payload.

#### Scenario: Qualifying without i-CROP memo or follow-up category
- **WHEN** a user submits all remaining required qualified-lead fields without Activity Memo, Follow-up Category, Mode/Source, Sub-source, Contact Method, or Next Activity
- **THEN** the lead is saved as Qualified with those fields unset and no validation error is shown

#### Scenario: Viewing a lead qualified before the removal
- **WHEN** a user opens the detail page of a lead that has previously saved i-CROP collection values
- **THEN** those values remain visible in the folded "All details" section
