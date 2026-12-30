// Solo para que `src/lib/prisma.ts` no lance al importar en tests unitarios.
// Nunca se conecta: las pruebas no usan la base de datos.
process.env.DATABASE_URL ??= "mysql://test:test@127.0.0.1:3306/sistepos_test_dummy";
