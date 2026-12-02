describe("API baseURL configuration", () => {
  const originalEnv = process.env.REACT_APP_API_URL;
  const originalLocation = window.location;

  const setHostname = (hostname) => {
    delete window.location;
    window.location = { ...originalLocation, hostname };
  };

  afterEach(() => {
    jest.resetModules();
    if (originalEnv === undefined) {
      delete process.env.REACT_APP_API_URL;
    } else {
      process.env.REACT_APP_API_URL = originalEnv;
    }
    window.location = originalLocation;
  });

  test("uses REACT_APP_API_URL override with highest priority when set", () => {
    process.env.REACT_APP_API_URL = "https://staging-api.example.com/api";
    setHostname("deploy-preview-1--sri-gayathri-fancy-religious.netlify.app");

    jest.isolateModules(() => {
      const apiModule = require("./api");
      expect(apiModule.getApiBaseUrl("localhost")).toBe("https://staging-api.example.com/api");
      expect(apiModule.getApiBaseUrl("www.srigayathrireligious.com")).toBe("https://staging-api.example.com/api");
      expect(apiModule.default.defaults.baseURL).toBe("https://staging-api.example.com/api");
    });
  });

  test("falls back to localhost backend when REACT_APP_API_URL is not configured", () => {
    delete process.env.REACT_APP_API_URL;
    setHostname("localhost");

    jest.isolateModules(() => {
      const apiModule = require("./api");
      expect(apiModule.getApiBaseUrl("localhost")).toBe("http://localhost:5000/api");
      expect(apiModule.default.defaults.baseURL).toBe("http://localhost:5000/api");
    });
  });

  test("falls back to existing production backend URL on non-localhost hosts when unset", () => {
    process.env.REACT_APP_API_URL = "   ";
    setHostname("www.srigayathrireligious.com");

    jest.isolateModules(() => {
      const apiModule = require("./api");
      expect(apiModule.getApiBaseUrl("www.srigayathrireligious.com")).toBe(
        "https://sri-gayathri-backend.onrender.com/api"
      );
      expect(apiModule.default.defaults.baseURL).toBe(
        "https://sri-gayathri-backend.onrender.com/api"
      );
    });
  });
});
