using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TopazErp_FrontEnd.Services;

namespace TopazErp_FrontEnd.Controllers;

public class ManageController: Controller
{
    private readonly ITopazErpApi _topazErpApi;

    public ManageController(ITopazErpApi topazErpApi)
    {
        _topazErpApi = topazErpApi;
    }

    public IActionResult Profile()
    {
                
        return View();
    }
    public IActionResult AuditTrail()
    {
            
        return View();
    }
    public IActionResult Modules()
    {
            
        return View();
    }
     public IActionResult Roles()
     {
                
         return View();
     }
     public IActionResult Subscription()
     {
            
         return View();
     }
     public IActionResult UpdatePassword()
     {
            
         return View();
     }
     public IActionResult Users()
     {
            
         return View();
     }
     
     public async Task<ActionResult> GetAuditLogs(DateTime startDate, DateTime endDate)
     {
         var result = await _topazErpApi.GetAuditLogs(startDate, endDate);
         return Json(result);
     }
}