import React from "react";
import type { SchoolProfile } from "../types";
import CertificateStudio from "./CertificateStudio";

interface CertificateMakerViewProps {
  schoolProfile: SchoolProfile | null;
  schoolLogo: string | null;
}

export default function CertificateMakerView({
  schoolProfile,
  schoolLogo,
}: CertificateMakerViewProps) {
  return (
    <CertificateStudio
      schoolProfile={schoolProfile}
      schoolLogo={schoolLogo}
    />
  );
}
