# Seguridad del servicio de cuentas

## Diseño previsto

- El launcher se comunica solo con endpoints HTTPS del backend; nunca se conecta directamente a la base de datos.
- El backend se ejecuta como funciones de Vercel y usa una base PostgreSQL alojada aparte.
- La cuenta Eclipse guarda únicamente nombre de usuario, hash de contraseña y los identificadores mínimos para vincular Discord y Microsoft.
- Las contraseñas se procesan en el servidor con scrypt usando parámetros recomendados por OWASP; nunca se guardan en texto plano ni se registran en logs.
- Los secretos de OAuth y la conexión a la base de datos se guardan como variables de entorno privadas del proyecto. Nunca se incluyen en el instalador ni en GitHub.
- Discord y Microsoft usan OAuth con `state` y PKCE donde corresponda. Se guardan los identificadores externos necesarios, no las contraseñas de esos servicios.
- La autenticación de Microsoft para vincular el perfil y la validación de licencia de Minecraft Java son comprobaciones distintas.
- Las sesiones serán revocables y se limitarán intentos de inicio de sesión y creación de cuentas.

## Límites

El cifrado del proveedor protege los datos almacenados en su plataforma, pero no corrige errores de permisos, endpoints vulnerables ni filtraciones de claves. Un atacante que comprometa el proyecto, el backend o una credencial con permisos excesivos podría alcanzar datos. Se debe usar una credencial de base de datos con permisos mínimos, activar MFA en las cuentas administradoras y mantener las claves fuera del repositorio.

## Estado

El backend inicial de cuentas está implementado, pero todavía no se ha desplegado ni conectado al launcher. Necesita crear la base de datos, ejecutar `database/schema.sql`, configurar variables privadas y registrar las URLs de retorno exactas para OAuth.



