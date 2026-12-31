export type CertificateTypeId =
  | "primary_testimonial"
  | "secondary_testimonial"
  | "tc"
  | "commendation"
  | "character"
  | "study"
  | "merit"
  | "participation";

export type FrameStyleId =
  | "prathomik"
  | "madhyamik"
  | "charpotro"
  | "proshongsa"
  | "alpona_sonod"
  | "chhapa_kagoj"
  | "rajmukut"
  | "swarnamala"
  | "swarnalata"
  | "royal_navy"
  | "emerald"
  | "shapla_sonod"
  | "nokshikantha"
  | "jamdani"
  | "poddar_dheu"
  | "shitalpati"
  | "dhaner_shish"
  | "joymalya"
  | "madhabilata"
  | "shapla"
  | "ekush"
  | "smritisoudho"
  | "alpona"
  | "none";

export type PatternId =
  | "plain"
  | "grid"
  | "wave"
  | "diamond"
  | "ruled"
  | "dots"
  | "honeycomb"
  | "woven"
  | "jamdani";

export type TitleStyleId =
  | "underline"
  | "ribbon"
  | "pill"
  | "outline"
  | "line"
  | "plaque"
  | "hexagon"
  | "diamond_line"
  | "plain";

export type CertFontId = "solaimanlipi" | "bangla" | "serif" | "handwriting";
export type InstituteFontId = "same" | "solaimanlipi" | "serif" | "bold";
export type StudentFontId = "solaimanlipi" | "handwriting" | "bangla";

export interface StudentCertData {
  serialNo: string;
  name: string;
  father: string;
  mother: string;
  village: string;
  postOffice: string;
  upazila: string;
  district: string;
  dob: string;
  className: string;
  roll: string;
  regNo: string;
  session: string;
  group: string;
  examName: string;
  board: string;
  passingYear: string;
  gpa: string;
  grade: string;
  admissionDate: string;
  leavingDate: string;
  paidTill: string;
  tcReason: string;
  eventName: string;
  position: string;
}

export interface CertificateSettings {
  typeId: CertificateTypeId;
  issueDate: string; // YYYY-MM-DD (empty = today)
  blankMode: boolean;

  // Design
  frameId: FrameStyleId;
  primaryColor: string;
  secondaryColor: string;
  paperColor: string;
  patternId: PatternId;
  titleStyle: TitleStyleId;

  // Text & Typography
  customTitle: string;
  customBody: string;
  certFont: CertFontId;
  instituteFont: InstituteFontId;
  studentFont: StudentFontId;
  instituteFontSize: number;
  titleFontSize: number;
  bodyFontSize: number;
  lineHeight: number;

  // Parts & Watermark
  showCounterfoil: boolean;
  showCutLine: boolean;
  showLogo: boolean;
  showGradingTable: boolean;
  showSerial: boolean;
  showDate: boolean;
  watermarkMode: "none" | "logo" | "name";
  watermarkOpacity: number;

  // Institute & Signatures
  instituteName: string;
  instituteAddress: string;
  instituteMobile: string;
  establishedYear: string;
  eiinCode: string;
  logoUrl: string;
  showLeftSign: boolean;
  leftSignTitle: string;
  leftSignName: string;
  leftSignImg: string;
  showRightSign: boolean;
  rightSignTitle: string;
  rightSignName: string;
  rightSignImg: string;
  showSeal: boolean;
}
