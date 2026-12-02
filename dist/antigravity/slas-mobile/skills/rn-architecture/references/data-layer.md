# Capa de datos en detalle: hook, provider multi-ruta y uploads

Léelo al escribir un hook de feature nuevo, un formulario repartido en varias rutas o un service con archivos. La forma del sobre, los errores y la paginación están en `slas-mobile-api-consumer`.

---

## 1. Hook de carga + guardado (plantilla)

```ts
// hooks/useProductForm.ts
import axios from "axios";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/context/AuthContext";
import type { BackendErrors } from "@/interfaces/IApi";
import { mapProductToForm, type ProductForm } from "@/interfaces/IProduct";
import { getProduct, updateProduct } from "@/services/ProductService";

const LOAD_ERROR = "No pudimos cargar el producto.";
const CONNECTION_ERROR = "Revisa tu conexión e inténtalo de nuevo.";

export interface ProductFormApi {
  form: ProductForm | null;
  loading: boolean;
  loadError: string | null;
  reload: () => Promise<void>;
  saving: boolean;
  generalError: string | null;
  getErrorMessage: (field: keyof ProductForm) => string | null;
  handleChange: <K extends keyof ProductForm>(name: K, value: ProductForm[K]) => void;
  save: () => Promise<boolean>;
}

export function useProductForm(id: number): ProductFormApi {
  const { triggerRefresh } = useAuth();

  const [form, setForm] = useState<ProductForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<BackendErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  // La pantalla puede desmontarse con la petición en vuelo.
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const product = await getProduct(id);
      if (mountedRef.current) setForm(mapProductToForm(product));
    } catch {
      if (mountedRef.current) setLoadError(LOAD_ERROR);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const getErrorMessage = useCallback(
    (field: keyof ProductForm) => errors[field]?.[0] ?? null,
    [errors]
  );

  const handleChange = useCallback(
    <K extends keyof ProductForm>(name: K, value: ProductForm[K]) => {
      setForm((prev) => (prev ? { ...prev, [name]: value } : prev));
    },
    []
  );

  const save = useCallback(async (): Promise<boolean> => {
    if (!form || saving) return false;          // guarda contra doble toque
    setSaving(true);
    setErrors({});
    setGeneralError(null);
    try {
      await updateProduct(id, form);
      if (mountedRef.current) triggerRefresh();
      return true;
    } catch (error) {
      if (!mountedRef.current) return false;
      if (axios.isAxiosError(error)) {
        const data = error.response?.data as { errors?: BackendErrors; message?: string } | undefined;
        if (error.response?.status === 422 && data?.errors) setErrors(data.errors);
        else setGeneralError(data?.message ?? CONNECTION_ERROR);
      } else {
        setGeneralError(CONNECTION_ERROR);
      }
      return false;
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  }, [form, saving, id, triggerRefresh]);

  return useMemo(
    () => ({ form, loading, loadError, reload: load, saving, generalError,
             getErrorMessage, handleChange, save }),
    [form, loading, loadError, load, saving, generalError, getErrorMessage, handleChange, save]
  );
}
```

Notas:

- La clasificación de errores (422, mensaje del backend, sin red) suele repetirse: si el proyecto ya tiene un helper o un hook genérico de envío (`useFormSubmit` o similar), úsalo en lugar de copiar el `catch`.
- Si el backend responde a la mutación sin el recurso (`data: []`), el hook vuelve a pedir el `show` para tener el estado real.
- Tras actualizar el perfil del usuario en sesión, rehidrata el contexto de Auth con los datos nuevos (cabeceras con nombre y foto).
- Validación local solo de lo obligatorio; los límites y reglas de negocio los dice el 422. No dupliques reglas del backend.
- Hápticos (`expo-haptics`) en éxito o error de una acción importante, no en cada toque.

---

## 2. Listados

- Un listado con scroll infinito usa el hook genérico del proyecto si existe (`useInfiniteList` o similar). No reimplementes el ciclo página / filtros / doble carga en cada feature.
- Lo que el hook de listado debe garantizar:
  - protección contra doble `onEndReached` mientras hay una página en vuelo;
  - `page` vuelve a 1 al cambiar un filtro;
  - el total sale del `meta` del backend, no de `data.length`;
  - una página siguiente fallida **no** se reintenta desde `onEndReached` mientras el error del pie esté visible (el cambio de altura vuelve a disparar `onEndReached` y entra en bucle de red); el reintento es un botón explícito;
  - filtros de texto con debounce (red celular);
  - el objeto de query no se reconstruye en cada render como dependencia de un efecto (bucle de peticiones).

---

## 3. Formulario repartido en varias rutas: provider en el `_layout.tsx`

Lo normal es que cada pantalla monte su hook. La excepción: **un solo formulario** repartido en varias rutas (p. ej. un perfil con secciones), donde el endpoint de guardado exige el recurso completo. Si cada ruta montara el hook, repetiría la carga en cada navegación y perdería lo editado.

Monta el hook **una vez** en el layout del stack y repártelo por contexto:

```tsx
// context/ProfileFormContext.tsx — no es un store: sostiene UNA instancia del hook
const ProfileFormContext = createContext<ProfileFormApi | null>(null);

export function ProfileFormProvider({ children }: { children: React.ReactNode }) {
  const api = useProfileForm();
  return <ProfileFormContext.Provider value={api}>{children}</ProfileFormContext.Provider>;
}

export function useProfileFormContext(): ProfileFormApi {
  const context = useContext(ProfileFormContext);
  if (!context) throw new Error("useProfileFormContext debe usarse dentro de <ProfileFormProvider>.");
  return context;
}
```

```tsx
// app/(user)/settings/profile/_layout.tsx
export default function ProfileSettingsLayout() {
  return (
    <ProfileFormProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </ProfileFormProvider>
  );
}
```

Úsalo solo cuando el formulario abarque de verdad varias rutas. Un formulario de una pantalla monta su hook en ella (o en el componente de pantalla de la feature que la ruta envuelve).

---

## 4. Uploads con `multipart/form-data`

- Los archivos se modelan como `RNFile = { uri: string; name: string; type: string }`, nunca como `File` del DOM.
- El campo de formulario es `string | RNFile`: el `string` es lo que el backend ya tiene; el `RNFile` es una selección local nueva. Un guard `isRNFile()` compartido decide si se adjunta: reenviar la URL existente como archivo suele dar 422.
- `FormData.append` solo acepta strings: convierte números con `String()`.
- Un data URI en base64 (firma, captura) se vuelca a un archivo real antes de adjuntarlo, o el puente nativo puede subir un archivo vacío sin error.
- El tipo DOM de `FormData.append` no contempla `{ uri, name, type }`: el único cast admitido es `file as unknown as Blob`, comentado.
- Si el backend es Laravel, un `PUT`/`PATCH` con archivos viaja como `POST` con method spoofing (`_method=PUT`, en la query o dentro del form-data según el endpoint): Laravel no parsea multipart en un `PUT` real. El detalle por endpoint está en `slas-mobile-api-consumer`.

```ts
export async function updateAvatar(form: AvatarForm): Promise<void> {
  const formData = new FormData();
  formData.append("name", form.name.trim());
  if (isRNFile(form.picture)) {
    const file = await toUploadableFile(form.picture);
    formData.append("picture", file as unknown as Blob); // RN acepta { uri, name, type }
  }
  await api.post(`${BASE}?_method=PUT`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
}
```

- Comprime antes de subir (`quality` < 1 en el picker) salvo que el backend exija el archivo original (dimensiones exactas).
- Valida tipo y dimensiones en el cliente cuando el backend tiene una regla estricta, para avisar antes de subir.
