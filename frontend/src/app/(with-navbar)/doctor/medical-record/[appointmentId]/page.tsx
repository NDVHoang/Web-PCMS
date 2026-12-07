import MedicalWorkspacePage from "@/components/features/doctor/MedicalWorkspacePage";

interface Props {
  params: Promise<{ appointmentId: string }>;
}

export async function generateMetadata({ params }: Props) {
  const { appointmentId } = await params;
  return {
    title: `Khám bệnh #${appointmentId} – PCMS`,
    description: "Không gian khám bệnh – Hệ thống PCMS",
  };
}

export default async function Page({ params }: Props) {
  const { appointmentId } = await params;
  return <MedicalWorkspacePage appointmentId={appointmentId} />;
}
