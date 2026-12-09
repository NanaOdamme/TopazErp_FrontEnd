using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TopazErp_FrontEnd.Models;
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
     
     public async Task<ActionResult> GetAllUsers(int pageNo, int pageSize)
     {
         var result = await _topazErpApi.GetAllUsers(pageNo, pageSize);
         return Json(result);
     }
     
     public async Task<IActionResult> CreateUser([FromBody] object input)
     {
         var result = await _topazErpApi.CreateUser(input);
         return Json(result);
     }
     public async Task<IActionResult> DeleteUser([FromQuery] long id)
     {
         var result = await _topazErpApi.DeleteUser(id);
         return Json(result);
     }
     
     public async Task<ActionResult> GetCurrentUser()
     {
         try
         {
             var result = await _topazErpApi.GetCurrentUser();
             return Json(result);
         }
         catch (HttpRequestException)
         {
             return StatusCode(502, new { success = false, message = "Unable to load the current user from the backend." });
         }
         catch (Exception)
         {
             return StatusCode(502, new { success = false, message = "The current user response was invalid." });
         }
     }
     public async Task<IActionResult> UpdateUser([FromBody] object input)
     {
         var result = await _topazErpApi.UpdateUser(input);
         return Json(result);
     }
     public async Task<ActionResult> ChangePassword(ChangePasswordDto input)
     {
         var result = await _topazErpApi.ChangePassword(input);
         return Json(result);
     }
     
     public async Task<ActionResult> GetRoles()
     {
         var result = await _topazErpApi.GetRoles();
         return Json(result);
     }
     
       
        
        
    
   
     
     public async Task<ActionResult> GetAllRoles(int pageNo, int pageSize)
     {
         var result = await _topazErpApi.GetAllRoles(pageNo, pageSize);
         return Json(result);
     }
     
     public async Task<ActionResult> GetAllPermissionsForRole(string roleName)
     {
         var result = await _topazErpApi.GetAllPermissionsForRole(roleName);
         return Json(result);
     }
     
     public async Task<ActionResult> GetPermissions()
     {
         var result = await _topazErpApi.GetPermissions();
         return Json(result);
     }
     
     public async Task<IActionResult> CreateRole([FromBody] object input)
     {
         var result = await _topazErpApi.CreateRole(input);
         return Json(result);
     }
     public async Task<IActionResult> UpdateRole([FromBody] object input)
     {
         var result = await _topazErpApi.UpdateRole(input);
         return Json(result);
     }
     public async Task<IActionResult> DeleteRole([FromQuery] int id)
     {
         var result = await _topazErpApi.DeleteRole(id);
         return Json(result);
     }
        
}