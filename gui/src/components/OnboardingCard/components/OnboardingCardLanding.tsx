import { useTranslation } from "../../../i18n";
import { SecondaryButton } from "../..";
import AivenueLogo from "../../svg/AivenueLogo";

export function OnboardingCardLanding({
  onSelectConfigure,
  isDialog,
}: {
  onSelectConfigure: () => void;
  isDialog?: boolean;
}) {
  const t = useTranslation();
  return (
    <div className="xs:px-0 max-full flex w-full flex-col items-center justify-center px-4 text-center">
      <div className="xs:flex hidden">
        <AivenueLogo height={75} />
      </div>

      <p className="mb-5 mt-0 w-full text-sm">
        {t("Get started with AI-powered coding by configuring your models")}
      </p>

      <SecondaryButton onClick={onSelectConfigure} className="w-full">
        {t("Configure your models")}
      </SecondaryButton>
    </div>
  );
}
