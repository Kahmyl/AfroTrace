export type CountryOption = {
  code: string;
  name: string;
  regions: string[];
};

export const africanCountryOptions: CountryOption[] = [
  { code: "NG", name: "Nigeria", regions: ["Lagos", "Abuja", "Kano", "Oyo", "Rivers", "Enugu", "Kaduna"] },
  { code: "GH", name: "Ghana", regions: ["Greater Accra", "Ashanti", "Central", "Eastern", "Northern", "Volta"] },
  { code: "SN", name: "Senegal", regions: ["Dakar", "Thies", "Saint-Louis", "Diourbel", "Kaolack", "Ziguinchor"] },
  { code: "KE", name: "Kenya", regions: ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Kiambu", "Kilifi"] },
  { code: "ZA", name: "South Africa", regions: ["Gauteng", "Western Cape", "KwaZulu-Natal", "Eastern Cape", "Limpopo", "Free State"] },
  { code: "ML", name: "Mali", regions: ["Bamako", "Segou", "Sikasso", "Mopti", "Kayes", "Koulikoro"] },
  { code: "ET", name: "Ethiopia", regions: ["Addis Ababa", "Oromia", "Amhara", "Tigray", "Sidama", "Afar"] },
  { code: "TZ", name: "Tanzania", regions: ["Dar es Salaam", "Zanzibar", "Arusha", "Dodoma", "Mwanza", "Tanga"] },
  { code: "CI", name: "Cote d'Ivoire", regions: ["Abidjan", "Yamoussoukro", "Bouake", "San Pedro", "Korhogo", "Daloa"] },
  { code: "MA", name: "Morocco", regions: ["Casablanca-Settat", "Marrakesh-Safi", "Rabat-Sale-Kenitra", "Fes-Meknes", "Tangier-Tetouan-Al Hoceima"] },
];

export function regionsForCountry(countryCode: string) {
  return africanCountryOptions.find((country) => country.code === countryCode)?.regions ?? [];
}
