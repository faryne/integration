package main

import (
	"net/http/httptest"
	"testing"

	"faryne.dev/config"
	"github.com/gofiber/fiber/v3"
	"github.com/stretchr/testify/require"
)

// 正式環境不放行本機 origin，但 Android App 的 https://localhost 要能呼叫 API。
func TestSiteCORSAllowsAndroidAppInProduction(t *testing.T) {
	env := config.EnvConfig()
	originalEnv, originalOrigins := env.AppEnvironment, env.CORSAllowOrigins
	env.AppEnvironment, env.CORSAllowOrigins = "production", ""
	t.Cleanup(func() { env.AppEnvironment, env.CORSAllowOrigins = originalEnv, originalOrigins })

	app := fiber.New()
	app.Use(corsMiddleware())
	app.Get("/nekomaid", func(c fiber.Ctx) error { return c.SendStatus(fiber.StatusOK) })

	for origin, want := range map[string]string{
		"https://localhost":     "https://localhost",
		"http://localhost:5174": "",
		"https://evil.example":  "",
	} {
		req := httptest.NewRequest("GET", "/nekomaid", nil)
		req.Header.Set("Origin", origin)
		res, err := app.Test(req)
		require.NoError(t, err)
		require.Equal(t, want, res.Header.Get("Access-Control-Allow-Origin"), origin)
	}
}
